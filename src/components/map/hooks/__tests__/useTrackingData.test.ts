import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { useTrackingData, EVENT_BATCH_MS, REFRESH_INTERVAL_MS } from '../useTrackingData';
import { resetActiveDeliveriesCache } from '@/lib/activeDeliveries';

/** Resposta do caso de teste corrente. E resolvida no ato da chamada (nao no mockReset),
 *  porque a etapa 229 guarda a lista em cache de modulo e cada caso precisa da sua. */
let proximaResposta: { data: unknown; error: unknown } = { data: [], error: null };
const responder = (data: unknown, error: unknown = null) => {
  proximaResposta = { data, error };
};
const eqMock = vi.fn();
/** Reproduz a cadeia real do supabase-js: `select()` -> `.eq()` -> `.order()` -> await. */
const selectMock = vi.fn(() => {
  const promise = Promise.resolve(proximaResposta);
  const result: Record<string, unknown> = {
    eq: (...args: unknown[]) => {
      eqMock(...args);
      return result;
    },
    // Etapa 229: a consulta compartilhada ordena por `last_updated`.
    order: () => promise,
    then: promise.then.bind(promise),
    catch: promise.catch.bind(promise),
    finally: promise.finally.bind(promise),
  };
  return result;
});
const removeChannelMock = vi.fn();
const onMock = vi.fn().mockReturnThis();
const subscribeMock = vi.fn().mockReturnValue({ unsubscribe: vi.fn() });
const channelMock = vi.fn(() => ({ on: onMock, subscribe: subscribeMock }));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    // `select()` encadeia `.eq('tracking_status','ACTIVE')` antes do await.
    from: vi.fn(() => ({ select: (...a: unknown[]) => selectMock(...a) })),
    channel: (...args: unknown[]) => channelMock(...(args as [])),
    removeChannel: (...args: unknown[]) => removeChannelMock(...args),
  },
}));

vi.mock('@/utils/logger', () => ({
  logger: { error: vi.fn(), info: vi.fn(), warn: vi.fn(), debug: vi.fn() },
}));

const baseRow = {
  id: 't1',
  order_id: 'o1',
  driver_id: 'd1',
  current_latitude: -23.5,
  current_longitude: -46.6,
  heading: 90,
  speed: 40,
  is_on_route: true,
  is_stopped: false,
  eta_minutes: 10,
};

describe('useTrackingData', () => {
  beforeEach(() => {
    // Etapa 229: a consulta e compartilhada e fica em cache no modulo.
    resetActiveDeliveriesCache();
    proximaResposta = { data: [], error: null };
    selectMock.mockReset();
    onMock.mockClear();
    subscribeMock.mockClear();
    channelMock.mockClear();
    removeChannelMock.mockClear();
  });

  it('faz o fetch inicial e popula trackingData/allTrackingData', async () => {
    responder([{ ...baseRow, driver: { vehicle_type: 'CAR' } }],
      );
    const { result } = renderHook(() => useTrackingData('ALL', 'ALL'));
    await waitFor(() => expect(result.current.trackingData).toHaveLength(1));
    expect(result.current.allTrackingData).toHaveLength(1);
    // Só entrega viva entra no mapa: tracking encerrado não pinta motorista fantasma.
    expect(eqMock).toHaveBeenCalledWith('tracking_status', 'ACTIVE');
  });

  it('filtra por tipo de veículo', async () => {
    responder([
        { ...baseRow, id: 'a', driver: { vehicle_type: 'CAR' } },
        { ...baseRow, id: 'b', driver: { vehicle_type: 'MOTORCYCLE' } },
      ],
      );
    const { result } = renderHook(() => useTrackingData('MOTORCYCLE', 'ALL'));
    await waitFor(() => expect(result.current.trackingData).toHaveLength(1));
    expect(result.current.trackingData[0].id).toBe('b');
    expect(result.current.allTrackingData).toHaveLength(2);
  });

  it('filtra por status STOPPED', async () => {
    responder([
        { ...baseRow, id: 'stopped', is_stopped: true },
        { ...baseRow, id: 'transit', is_on_route: true, is_stopped: false },
      ],
      );
    const { result } = renderHook(() => useTrackingData('ALL', 'STOPPED'));
    await waitFor(() => expect(result.current.trackingData).toHaveLength(1));
    expect(result.current.trackingData[0].id).toBe('stopped');
  });

  it('filtra por status OFF_ROUTE e IN_TRANSIT', async () => {
    responder([
        { ...baseRow, id: 'off', is_on_route: false, is_stopped: false },
        { ...baseRow, id: 'transit', is_on_route: true, is_stopped: false },
      ],
      );
    const { result, rerender } = renderHook(
      ({ s }: { s: 'OFF_ROUTE' | 'IN_TRANSIT' }) => useTrackingData('ALL', s),
      { initialProps: { s: 'OFF_ROUTE' } },
    );
    await waitFor(() => expect(result.current.trackingData.map(r => r.id)).toEqual(['off']));

    rerender({ s: 'IN_TRANSIT' });
    await waitFor(() => expect(result.current.trackingData.map(r => r.id)).toEqual(['transit']));
  });

  it('remove o canal Realtime ao desmontar', async () => {
    responder([]);
    const { unmount } = renderHook(() => useTrackingData('ALL', 'ALL'));
    await waitFor(() => expect(selectMock).toHaveBeenCalled());
    unmount();
    // Etapa 229: dois canais inscritos (o do hook e o da fonte compartilhada) saem juntos.
    expect(removeChannelMock).toHaveBeenCalledTimes(2);
  });

  it('usa o intervalo como rede de seguranca (30 s)', async () => {
    responder([]);
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      renderHook(() => useTrackingData('ALL', 'ALL'));
      await vi.waitFor(() => expect(selectMock).toHaveBeenCalledTimes(1));

      await act(async () => {
        await vi.advanceTimersByTimeAsync(REFRESH_INTERVAL_MS);
      });
      expect(selectMock).toHaveBeenCalledTimes(2);

      await act(async () => {
        await vi.advanceTimersByTimeAsync(REFRESH_INTERVAL_MS);
      });
      expect(selectMock).toHaveBeenCalledTimes(3);
    } finally {
      vi.useRealTimers();
    }
  });

  /** Dispara o handler registrado em `.on('postgres_changes', ...)`. */
  const emitirEvento = async (payload: Record<string, unknown>) => {
    const handler = onMock.mock.calls.at(-1)?.[2] as (p: unknown) => void;
    await act(async () => {
      handler(payload);
      await new Promise(r => setTimeout(r, EVENT_BATCH_MS + 50));
    });
  };

  it('aplica o evento de GPS na linha existente sem refazer a consulta', async () => {
    responder([{ ...baseRow, driver: { name: 'Ana', vehicle_type: 'CAR', phone: null } }],
      );
    const { result } = renderHook(() => useTrackingData('ALL', 'ALL'));
    await waitFor(() => expect(result.current.trackingData).toHaveLength(1));
    expect(selectMock).toHaveBeenCalledTimes(1);

    await emitirEvento({
      eventType: 'UPDATE',
      new: { ...baseRow, current_latitude: -22.9, eta_minutes: 3 },
    });

    expect(selectMock).toHaveBeenCalledTimes(1);
    expect(result.current.trackingData[0].current_latitude).toBe(-22.9);
    expect(result.current.trackingData[0].eta_minutes).toBe(3);
    // Join carregado no fetch inicial tem de sobreviver ao merge.
    expect(result.current.trackingData[0].driver?.name).toBe('Ana');
    expect(result.current.allTrackingData[0].current_latitude).toBe(-22.9);
  });

  it('reavalia o filtro na linha mesclada (nao deixa linha filtrável reaparecer)', async () => {
    responder([
        { ...baseRow, id: 'parado', is_stopped: true },
        { ...baseRow, id: 'andando', is_stopped: false },
      ],
      );
    const { result } = renderHook(() => useTrackingData('ALL', 'STOPPED'));
    await waitFor(() => expect(result.current.trackingData.map(r => r.id)).toEqual(['parado']));

    // 'andando' parou de se mover: agora casa com o filtro.
    await emitirEvento({ eventType: 'UPDATE', new: { ...baseRow, id: 'andando', is_stopped: true } });
    expect(result.current.trackingData.map(r => r.id).sort()).toEqual(['andando', 'parado']);

    // 'parado' voltou a andar: sai do filtro.
    await emitirEvento({ eventType: 'UPDATE', new: { ...baseRow, id: 'parado', is_stopped: false } });
    expect(result.current.trackingData.map(r => r.id)).toEqual(['andando']);
  });

  it('remove a linha quando o tracking e encerrado ou apagado', async () => {
    responder([{ ...baseRow }]);
    const { result } = renderHook(() => useTrackingData('ALL', 'ALL'));
    await waitFor(() => expect(result.current.trackingData).toHaveLength(1));

    await emitirEvento({ eventType: 'UPDATE', new: { ...baseRow, tracking_status: 'INACTIVE' } });
    expect(result.current.trackingData).toHaveLength(0);
    expect(result.current.allTrackingData).toHaveLength(0);
  });
});
