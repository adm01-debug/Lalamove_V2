import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const rpc = vi.fn();
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { rpc: (...args: unknown[]) => rpc(...args) },
}));

import {
  EVENTOS_DE_NAVEGACAO,
  amostraDoHeatmap,
  cancelarTarefa,
  celulaDaGrade,
  concluirTarefa,
  descarregar,
  idDaSessao,
  iniciarTarefa,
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
    expect(EVENTOS_DE_NAVEGACAO).toHaveLength(14);
    expect(EVENTOS_DE_NAVEGACAO).toContain('fab_click');
    expect(EVENTOS_DE_NAVEGACAO).toContain('task_start');
    expect(EVENTOS_DE_NAVEGACAO).toContain('task_end');
    expect(EVENTOS_DE_NAVEGACAO).toContain('wizard_abandon');
    expect(EVENTOS_DE_NAVEGACAO).toContain('dead_end');
    expect(EVENTOS_DE_NAVEGACAO).toContain('click_grid');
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

describe('tempo de tarefa (etapa 170)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    telemetriaDeNavegacaoParaTeste.limpar();
    rpc.mockReset().mockResolvedValue({ data: 1, error: null });
    sessionStorage.clear();
  });

  afterEach(() => {
    telemetriaDeNavegacaoParaTeste.limpar();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('emite task_start no inicio e task_end com a duracao medida', () => {
    const agora = vi.spyOn(performance, 'now').mockReturnValueOnce(1000).mockReturnValueOnce(4500);
    iniciarTarefa('criar_pedido');
    expect(concluirTarefa('criar_pedido')).toBe(3500);
    expect(agora).toHaveBeenCalledTimes(2);
    const buffer = telemetriaDeNavegacaoParaTeste.buffer();
    expect(buffer[0]).toMatchObject({ event: 'task_start', task_id: 'criar_pedido' });
    expect(buffer[1]).toMatchObject({ event: 'task_end', task_id: 'criar_pedido', duration_ms: 3500 });
  });

  it('nao reinicia o relogio se a tarefa ja esta em andamento', () => {
    vi.spyOn(performance, 'now').mockReturnValueOnce(100).mockReturnValueOnce(2100);
    iniciarTarefa('aprovar_motorista');
    iniciarTarefa('aprovar_motorista');
    expect(concluirTarefa('aprovar_motorista')).toBe(2000);
    expect(telemetriaDeNavegacaoParaTeste.buffer().filter((e) => e.event === 'task_start')).toHaveLength(1);
  });

  it('nao emite task_end sem inicio registrado', () => {
    expect(concluirTarefa('achar_pedido')).toBeNull();
    expect(telemetriaDeNavegacaoParaTeste.buffer()).toHaveLength(0);
  });

  it('cancelar descarta a tarefa sem contar conclusao', () => {
    vi.spyOn(performance, 'now').mockReturnValue(100);
    iniciarTarefa('responder_alerta');
    cancelarTarefa('responder_alerta');
    expect(concluirTarefa('responder_alerta')).toBeNull();
    expect(telemetriaDeNavegacaoParaTeste.buffer().some((e) => e.event === 'task_end')).toBe(false);
  });
});

describe('heatmap de cliques (etapa 176)', () => {
  it('sorteia cerca de 5% das sessoes para a amostra, de forma estavel', () => {
    let dentro = 0;
    for (let i = 0; i < 10_000; i += 1) {
      if (amostraDoHeatmap(`sessao-${i}`)) dentro += 1;
    }
    expect(dentro).toBeGreaterThan(300);
    expect(dentro).toBeLessThan(700);
    expect(amostraDoHeatmap('sessao-fixa')).toBe(amostraDoHeatmap('sessao-fixa'));
  });

  it('converte a coordenada do clique na celula da grade 20x20', () => {
    expect(celulaDaGrade(0, 0, 1000, 800)).toBe('0,0');
    expect(celulaDaGrade(999, 799, 1000, 800)).toBe('19,19');
    expect(celulaDaGrade(380, 380, 1024, 768)).toBe('7,9');
    expect(celulaDaGrade(1001, 10, 1000, 800)).toBeNull();
    expect(celulaDaGrade(10, -1, 1000, 800)).toBeNull();
    expect(celulaDaGrade(10, 10, 0, 800)).toBeNull();
  });
});
