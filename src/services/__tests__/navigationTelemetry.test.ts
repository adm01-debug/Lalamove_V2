import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const rpc = vi.fn();
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { rpc: (...args: unknown[]) => rpc(...args) },
}));

import {
  EVENTOS_DE_NAVEGACAO,
  descarregar,
  idDaSessao,
  normalizarRota,
  telemetriaDeNavegacaoParaTeste,
  trackNavigation,
} from '@/services/navigationTelemetry';

describe('navigationTelemetry (etapas 166/167)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    telemetriaDeNavegacaoParaTeste.limpar();
    rpc.mockReset().mockResolvedValue({ data: 1, error: null });
    sessionStorage.clear();
  });

  afterEach(() => {
    telemetriaDeNavegacaoParaTeste.limpar();
    vi.useRealTimers();
  });

  it('nao envia nada na primeira tela: guarda no buffer', () => {
    trackNavigation({ event: 'route_change', to_path: '/orders' });
    expect(rpc).not.toHaveBeenCalled();
    expect(telemetriaDeNavegacaoParaTeste.buffer()).toHaveLength(1);
  });

  it('envia o lote depois de 5 s', async () => {
    trackNavigation({ event: 'route_change', to_path: '/orders' });
    await vi.advanceTimersByTimeAsync(5_000);
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc.mock.calls[0][0]).toBe('registrar_eventos_navegacao');
    const { _eventos } = rpc.mock.calls[0][1] as { _eventos: Array<{ event: string; to_path?: string }> };
    expect(_eventos).toHaveLength(1);
    expect(_eventos[0]).toMatchObject({ event: 'route_change', to_path: '/orders' });
    expect(telemetriaDeNavegacaoParaTeste.buffer()).toHaveLength(0);
  });

  it('envia ao juntar 10 eventos sem esperar os 5 s', async () => {
    for (let i = 0; i < 10; i += 1) trackNavigation({ event: 'overlay_open', from_path: `/tela-${i}` });
    await vi.advanceTimersByTimeAsync(0);
    expect(rpc).toHaveBeenCalledTimes(1);
    expect((rpc.mock.calls[0][1] as { _eventos: unknown[] })._eventos).toHaveLength(10);
  });

  it('navegar 20 telas custa no maximo 2 chamadas', async () => {
    for (let i = 0; i < 20; i += 1) trackNavigation({ event: 'route_change', to_path: `/tela-${i}` });
    await vi.advanceTimersByTimeAsync(5_000);
    expect(rpc.mock.calls.length).toBeLessThanOrEqual(2);
  });

  it('descarta evento desconhecido', () => {
    trackNavigation({ event: 'evento_inventado' as never });
    expect(telemetriaDeNavegacaoParaTeste.buffer()).toHaveLength(0);
  });

  it('anexa session_id e viewport em todos os eventos', () => {
    trackNavigation({ event: 'rage_click', to_path: '/orders' });
    const [evento] = telemetriaDeNavegacaoParaTeste.buffer();
    expect(evento.session_id).toBe(idDaSessao());
    expect(evento.viewport).toMatch(/^\d+x\d+$/);
  });

  it('mantem o session_id na mesma aba', () => {
    const primeiro = idDaSessao();
    telemetriaDeNavegacaoParaTeste.limpar();
    expect(idDaSessao()).toBe(sessionStorage.getItem('nav-session-id'));
    expect(typeof primeiro).toBe('string');
  });

  it('nao lanca quando a RPC falha', async () => {
    rpc.mockResolvedValue({ data: null, error: { message: 'indisponivel' } });
    trackNavigation({ event: 'route_change', to_path: '/orders' });
    await expect(descarregar()).resolves.toBeUndefined();
    expect(rpc).toHaveBeenCalledTimes(1);
  });

  it('preserva a lista completa de eventos da etapa 167', () => {
    expect(EVENTOS_DE_NAVEGACAO).toHaveLength(10);
    expect(EVENTOS_DE_NAVEGACAO).toContain('wizard_abandon');
    expect(EVENTOS_DE_NAVEGACAO).toContain('dead_end');
  });
});

describe('normalizarRota (etapa 175)', () => {
  it('troca id de pedido por :id', () => {
    expect(normalizarRota('/orders/LAL-12345')).toBe('/orders/:id');
    expect(normalizarRota('/drivers/8f14e45f-ceea-467a-9d5b-2c1c0e1f0000')).toBe('/drivers/:id');
    expect(normalizarRota('/orders/4321')).toBe('/orders/:id');
  });

  it('mantem rota sem id e so os filtros conhecidos', () => {
    expect(normalizarRota('/orders')).toBe('/orders');
    expect(normalizarRota('/orders?q=Joao+da+Silva&status=pending')).toBe('/orders?status=pending');
    expect(normalizarRota('/telemetria?aba=navegacao')).toBe('/telemetria?aba=navegacao');
  });

  it('nao grava termo de busca nem valor longo', () => {
    expect(normalizarRota('/orders?q=cliente+tal')).toBe('/orders');
    expect(normalizarRota('/orders?status=busca-livre-do-cliente-com-mais-de-trinta')).toBe('/orders?status=:id');
  });
});
