import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fetchAnalysisData } from '../usePredictiveAnalysis';

// A analise preditiva precisa ler o estado REAL do motorista: alertas abertos do
// Guardian. O limiar cadastrado no pedido e tolerancia, nao medicao (etapa 125).
const tabelas: Record<string, unknown[]> = {};
const capturado: Record<string, unknown[]> = {};

vi.mock('@/integrations/supabase/client', () => {
  const montar = (tabela: string) => {
    const q: Record<string, unknown> = {};
    const registrar = (metodo: string) => (...args: unknown[]) => {
      (capturado[tabela] ||= []).push({ metodo, valor: args.length === 1 ? args[0] : args[1] });
      return q;
    };
    for (const m of ['select', 'in', 'eq', 'gte', 'limit', 'order']) q[m] = registrar(m);
    q.then = (res: (v: unknown) => unknown) =>
      Promise.resolve({ data: tabelas[tabela] ?? [], error: null }).then(res);
    return q;
  };
  return { supabase: { from: (t: string) => montar(t) } };
});

const pedido = (over: Record<string, unknown> = {}) => ({
  id: 'o1',
  status: 'ON_GOING',
  delay_minutes: 0,
  driver_id: 'd1',
  lalamove_id: 'LM-1',
  route_deviation_threshold_minutes: 30,
  stalled_threshold_minutes: 40,
  ...over,
});

beforeEach(() => {
  for (const k of Object.keys(tabelas)) delete tabelas[k];
  for (const k of Object.keys(capturado)) delete capturado[k];
  tabelas.lalamove_orders = [pedido()];
});

describe('fetchAnalysisData - motorista parado e desvio (etapa 125)', () => {
  it('tolerancia alta no pedido nao marca motorista como parado', async () => {
    const d = await fetchAnalysisData();
    expect(d.stalledDrivers).toHaveLength(0);
    expect(d.offRouteDrivers).toHaveLength(0);
  });

  it('delay alto com tolerancia folgada tambem nao marca parado', async () => {
    tabelas.lalamove_orders = [pedido({ delay_minutes: 45 })];
    const d = await fetchAnalysisData();
    expect(d.stalledDrivers).toHaveLength(0);
  });

  it('alerta DRIVER_STOPPED aberto vira motorista parado, com os minutos do alerta', async () => {
    tabelas.alerts = [
      { id: 'a1', type: 'DRIVER_STOPPED', order_id: 'o1', driver_id: 'd1', metadata: { stopped_minutes: 22 } },
    ];
    const d = await fetchAnalysisData();
    expect(d.stalledDrivers).toHaveLength(1);
    expect(d.stalledDrivers[0]).toMatchObject({ id: 'd1', minutes: 22, orderId: 'o1', lalamoveId: 'LM-1' });
  });

  it('alerta ROUTE_DEVIATION aberto vira desvio com a distancia do alerta', async () => {
    tabelas.alerts = [
      { id: 'a2', type: 'ROUTE_DEVIATION', order_id: 'o1', driver_id: 'd1', metadata: { deviation_km: 3.4 } },
    ];
    const d = await fetchAnalysisData();
    expect(d.offRouteDrivers).toHaveLength(1);
    expect(d.offRouteDrivers[0]).toMatchObject({ id: 'd1', deviation: 3.4 });
  });

  it('analisa todo pedido com motorista, inclusive DELIVERING', async () => {
    await fetchAnalysisData();
    const valores = (capturado.lalamove_orders ?? []).map(m => (m as { valor: unknown }).valor);
    expect(valores).toContainEqual(['MATCHED', 'ON_GOING', 'PICKED_UP', 'DELIVERING']);
  });

  it('consulta so alertas de parada e desvio, e so os nao dispensados', async () => {
    await fetchAnalysisData();
    const valores = (capturado.alerts ?? []).map(m => (m as { valor: unknown }).valor);
    expect(valores).toContainEqual(['DRIVER_STOPPED', 'ROUTE_DEVIATION']);
    expect(valores).toContain(false);
  });

  it('alerta sem pedido correspondente na lista nao quebra', async () => {
    tabelas.alerts = [{ id: 'a3', type: 'DRIVER_STOPPED', order_id: 'sumiu', driver_id: 'd9', metadata: {} }];
    const d = await fetchAnalysisData();
    expect(d.stalledDrivers).toHaveLength(1);
    expect(d.stalledDrivers[0]).toMatchObject({ orderId: 'sumiu', minutes: 0 });
  });
});