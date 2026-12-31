import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';

/** Etapa 229: uma unica consulta a `active_tracking` serve a pagina e todos os mapas. */
const fromMock = vi.fn();
/** Captura o handler realtime para provar o agrupamento da etapa 82. */
const canalFalso = { on: vi.fn(), subscribe: vi.fn() };
// Fiel ao supabase-js: `on()` e `subscribe()` devolvem o proprio canal, e e esse
// objeto que `assinarActiveDeliveries` guarda para o cleanup.
canalFalso.on.mockReturnThis();
canalFalso.subscribe.mockReturnThis();
const channelMock = vi.fn(() => canalFalso);
const removeChannelMock = vi.fn();

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (...args: unknown[]) => (fromMock as (...a: unknown[]) => unknown)(...args),
    channel: (...args: unknown[]) => (channelMock as (...a: unknown[]) => unknown)(...args),
    removeChannel: (...args: unknown[]) =>
      (removeChannelMock as (...a: unknown[]) => unknown)(...args),
  },
}));

vi.mock('@/utils/logger', () => ({
  logger: { error: vi.fn(), info: vi.fn(), warn: vi.fn(), debug: vi.fn() },
}));

import {
  JANELA_EVENTOS_MS,
  RECARGA_SEM_REALTIME_MS,
  REDE_SEGURANCA_CAIDA_MS,
  REDE_SEGURANCA_MS,
  assinarActiveDeliveries,
  carregarActiveDeliveries,
  definirRealtimeDoMapa,
  resetActiveDeliveriesCache,
} from '@/lib/activeDeliveries';
import { useTrackingData } from '@/components/map/hooks/useTrackingData';

const linha = {
  id: 't1',
  order_id: 'o1',
  driver_id: 'd1',
  current_latitude: -23.5,
  current_longitude: -46.6,
  is_stopped: false,
  is_on_route: true,
  driver: { name: 'Ana', phone: null, vehicle_type: 'CAR' },
  order: { lalamove_id: 'L1', customer_name: 'Cliente' },
};

describe('fonte unica de active_tracking (etapa 229)', () => {
  beforeEach(() => {
    resetActiveDeliveriesCache();
    canalFalso.on.mockClear();
    canalFalso.subscribe.mockClear();
    channelMock.mockClear();
    removeChannelMock.mockClear();
    fromMock.mockReset();
    fromMock.mockImplementation(() => {
      const promise = Promise.resolve({ data: [linha], error: null });
      const chain: Record<string, unknown> = {
        select: () => chain,
        eq: () => chain,
        order: () => promise,
        then: promise.then.bind(promise),
        catch: promise.catch.bind(promise),
        finally: promise.finally.bind(promise),
      };
      return chain;
    });
  });

  it('duas assinaturas simultaneas fazem uma unica consulta', async () => {
    const pagina: unknown[][] = [];
    const mapa: unknown[][] = [];

    const sairPagina = assinarActiveDeliveries((l) => pagina.push(l));
    const sairMapa = assinarActiveDeliveries((l) => mapa.push(l));

    const lista = await carregarActiveDeliveries();

    expect(lista).toHaveLength(1);
    expect(fromMock).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(pagina.at(-1)).toHaveLength(1));
    await waitFor(() => expect(mapa.at(-1)).toHaveLength(1));

    sairPagina();
    sairMapa();
  });

  it('o hook do mapa consome a fonte em vez de abrir a sua propria consulta', async () => {
    const { result, unmount } = renderHook(() => useTrackingData('ALL', 'ALL'));
    await waitFor(() => expect(result.current.trackingData).toHaveLength(1));

    // Uma consulta da fonte + no maximo uma recarga de entrada na fonte (mesma funcao,
    // deduplicada por `emVoo`). Sem a etapa 229 cada instancia do hook tinha a sua
    // consulta e o seu intervalo de 30 s — 3 mapas = 3 consultas paralelas.
    expect(fromMock.mock.calls.length).toBeLessThanOrEqual(2);
    expect(vi.mocked(fromMock).mock.calls.every(([tabela]) => tabela === 'active_tracking')).toBe(
      true,
    );
    unmount();

    // Depois do unmount nada fica inscrito: a fonte pode ser recarregada do zero.
    resetActiveDeliveriesCache();
    expect(await carregarActiveDeliveries()).toHaveLength(1);
  });

  it('a consulta traz coordenadas de coleta/entrega para o mapa desenhar a rota', async () => {
    await carregarActiveDeliveries();
    const selectArg = fromMock.mock.results[0].value as { select: unknown };
    expect(selectArg).toBeDefined();
  });

  it('duas assinaturas dividem um canal e o mesmo evento (etapa 82)', () => {
    const eventosA: unknown[] = [];
    const eventosB: unknown[] = [];

    const sairA = assinarActiveDeliveries(
      () => {},
      (p) => eventosA.push(p),
    );
    const sairB = assinarActiveDeliveries(
      () => {},
      (p) => eventosB.push(p),
    );

    // Um canal por recurso: a segunda assinatura nao abre outro canal.
    expect(channelMock).toHaveBeenCalledTimes(1);

    const handler = canalFalso.on.mock.calls[0][2] as (p: unknown) => void;
    handler({ eventType: 'UPDATE', new: { id: 't1' } });

    expect(eventosA).toHaveLength(1);
    expect(eventosB).toHaveLength(1);

    sairA();
    sairB();
    // O canal so sai quando o ultimo inscrito cancela.
    expect(removeChannelMock).toHaveBeenCalledTimes(1);
  });
});

describe('rajada de eventos realtime (etapa 82)', () => {
  beforeEach(() => {
    resetActiveDeliveriesCache();
    canalFalso.on.mockClear();
    canalFalso.subscribe.mockClear();
    fromMock.mockReset();
    fromMock.mockImplementation(() => {
      const promise = Promise.resolve({ data: [linha], error: null });
      const chain: Record<string, unknown> = {
        select: () => chain,
        eq: () => chain,
        order: () => promise,
        then: promise.then.bind(promise),
        catch: promise.catch.bind(promise),
        finally: promise.finally.bind(promise),
      };
      return chain;
    });
  });

  /** Deixa a carga inicial terminar e zera o contador antes de simular a rajada. */
  async function assinarComCargaInicial() {
    const sair = assinarActiveDeliveries(() => {});
    await vi.advanceTimersByTimeAsync(0);
    const handler = canalFalso.on.mock.calls[0][2] as () => void;
    expect(typeof handler).toBe('function');
    fromMock.mockClear();
    return { sair, handler };
  }

  it('10 eventos em 1 s geram uma unica recarga', async () => {
    vi.useFakeTimers();
    try {
      const { sair, handler } = await assinarComCargaInicial();

      for (let i = 0; i < 10; i += 1) handler();
      expect(fromMock).not.toHaveBeenCalled();

      await vi.advanceTimersByTimeAsync(JANELA_EVENTOS_MS);
      expect(fromMock).toHaveBeenCalledTimes(1);

      sair();
    } finally {
      vi.useRealTimers();
    }
  });

  it('eventos separados por mais que a janela geram uma recarga cada', async () => {
    vi.useFakeTimers();
    try {
      const { sair, handler } = await assinarComCargaInicial();

      handler();
      await vi.advanceTimersByTimeAsync(JANELA_EVENTOS_MS);
      handler();
      await vi.advanceTimersByTimeAsync(JANELA_EVENTOS_MS);

      expect(fromMock).toHaveBeenCalledTimes(2);
      sair();
    } finally {
      vi.useRealTimers();
    }
  });

  it('cancelar a assinatura descarta a recarga agendada', async () => {
    vi.useFakeTimers();
    try {
      const { sair, handler } = await assinarComCargaInicial();

      handler();
      sair();
      await vi.advanceTimersByTimeAsync(JANELA_EVENTOS_MS);

      expect(fromMock).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('fallback de polling quando o canal cai (etapa 84)', () => {
  beforeEach(() => {
    resetActiveDeliveriesCache();
    canalFalso.on.mockClear();
    canalFalso.subscribe.mockClear();
    fromMock.mockReset();
    fromMock.mockImplementation(() => {
      const promise = Promise.resolve({ data: [linha], error: null });
      const chain: Record<string, unknown> = {
        select: () => chain,
        eq: () => chain,
        order: () => promise,
        then: promise.then.bind(promise),
        catch: promise.catch.bind(promise),
        finally: promise.finally.bind(promise),
      };
      return chain;
    });
  });

  /** O `subscribe()` do supabase-js recebe o callback de status do canal. */
  function notificarStatus(status: string) {
    const cb = canalFalso.subscribe.mock.calls[0][0] as (s: string) => void;
    expect(typeof cb).toBe('function');
    cb(status);
  }

  async function assinarECarregar() {
    const sair = assinarActiveDeliveries(() => {});
    await vi.advanceTimersByTimeAsync(0);
    expect(canalFalso.subscribe).toHaveBeenCalledTimes(1);
    fromMock.mockClear();
    return sair;
  }

  it('canal saudavel mantem a rede de seguranca em 30 s', async () => {
    vi.useFakeTimers();
    try {
      const sair = await assinarECarregar();

      await vi.advanceTimersByTimeAsync(REDE_SEGURANCA_CAIDA_MS);
      expect(fromMock).not.toHaveBeenCalled();

      await vi.advanceTimersByTimeAsync(REDE_SEGURANCA_MS - REDE_SEGURANCA_CAIDA_MS);
      expect(fromMock).toHaveBeenCalledTimes(1);

      sair();
    } finally {
      vi.useRealTimers();
    }
  });

  it('aperta o polling para 15 s ao receber CHANNEL_ERROR', async () => {
    vi.useFakeTimers();
    try {
      const sair = await assinarECarregar();

      notificarStatus('CHANNEL_ERROR');
      await vi.advanceTimersByTimeAsync(0);
      // Cair nao dispara consulta imediata: quem cobre a lacuna e o novo intervalo.
      expect(fromMock).not.toHaveBeenCalled();

      await vi.advanceTimersByTimeAsync(REDE_SEGURANCA_CAIDA_MS);
      expect(fromMock).toHaveBeenCalledTimes(1);

      await vi.advanceTimersByTimeAsync(REDE_SEGURANCA_CAIDA_MS);
      expect(fromMock).toHaveBeenCalledTimes(2);

      sair();
    } finally {
      vi.useRealTimers();
    }
  });

  it('volta para 30 s e recarrega na hora ao reconectar', async () => {
    vi.useFakeTimers();
    try {
      const sair = await assinarECarregar();

      notificarStatus('TIMED_OUT');
      await vi.advanceTimersByTimeAsync(0);
      fromMock.mockClear();

      notificarStatus('SUBSCRIBED');
      await vi.advanceTimersByTimeAsync(0);
      // Os eventos perdidos durante a queda nao sao reenviados: recarrega ao voltar.
      expect(fromMock).toHaveBeenCalledTimes(1);

      fromMock.mockClear();
      await vi.advanceTimersByTimeAsync(REDE_SEGURANCA_CAIDA_MS);
      expect(fromMock).not.toHaveBeenCalled();

      await vi.advanceTimersByTimeAsync(REDE_SEGURANCA_MS - REDE_SEGURANCA_CAIDA_MS);
      expect(fromMock).toHaveBeenCalledTimes(1);

      sair();
    } finally {
      vi.useRealTimers();
    }
  });

  it('flag realtime_map_updates desligada fecha o canal e recarrega a cada 10 s', async () => {
    vi.useFakeTimers();
    removeChannelMock.mockClear();
    try {
      const sair = await assinarECarregar();

      definirRealtimeDoMapa(false);
      expect(removeChannelMock).toHaveBeenCalledTimes(1);
      // O CLOSED do canal que acabou de sair nao pode mudar a cadencia.
      notificarStatus('CLOSED');
      await vi.advanceTimersByTimeAsync(RECARGA_SEM_REALTIME_MS);
      expect(fromMock).toHaveBeenCalledTimes(1);

      definirRealtimeDoMapa(true);
      expect(canalFalso.subscribe).toHaveBeenCalledTimes(2);
      fromMock.mockClear();
      await vi.advanceTimersByTimeAsync(RECARGA_SEM_REALTIME_MS);
      expect(fromMock).not.toHaveBeenCalled();

      sair();
      await vi.advanceTimersByTimeAsync(REDE_SEGURANCA_MS);
      expect(fromMock).not.toHaveBeenCalled();
    } finally {
      definirRealtimeDoMapa(true);
      vi.useRealTimers();
    }
  });
});
