import { describe, it, expect, vi, beforeEach } from 'vitest';

const { mockCalls, mockLotes } = vi.hoisted(() => ({
  mockCalls: [] as Array<{ metodo: string; valor: unknown }>,
  mockLotes: { value: [] as Array<{ data: unknown[] | null; error: unknown }> },
}));

vi.mock('@/integrations/supabase/client', () => {
  const builder: Record<string, unknown> = {};
  const registrar = (metodo: string) => (valor: unknown) => {
    mockCalls.push({ metodo, valor });
    return builder;
  };
  builder.select = registrar('select');
  builder.gte = registrar('gte');
  builder.lte = registrar('lte');
  builder.order = registrar('order');
  builder.range = (from: number, to: number) => {
    mockCalls.push({ metodo: 'range', valor: [from, to] });
    return builder;
  };
  builder.then = (resolve: (v: unknown) => unknown) => {
    const proximo = mockLotes.value.shift() ?? { data: [], error: null };
    return Promise.resolve(proximo).then(resolve);
  };
  return { supabase: { from: () => builder } };
});

vi.mock('@/utils/logger', () => ({ logger: { warn: vi.fn(), error: vi.fn() } }));

import { fetchReportOrders } from '../reportData';

function lote(n: number) {
  return Array.from({ length: n }, (_, i) => ({ id: String(i) }));
}

describe('fetchReportOrders pagina o periodo inteiro (QA-217)', () => {
  beforeEach(() => { mockCalls.length = 0; mockLotes.value = []; });

  it('junta todos os lotes de 1000 ate o ultimo incompleto', async () => {
    mockLotes.value = [
      { data: lote(1000), error: null },
      { data: lote(1000), error: null },
      { data: lote(300), error: null },
    ];
    const r = await fetchReportOrders(new Date('2026-01-01T00:00:00Z'), new Date('2026-01-31T23:59:59Z'));
    expect(r).toHaveLength(2300);
    const ranges = mockCalls.filter(c => c.metodo === 'range').map(c => c.valor);
    expect(ranges).toEqual([[0, 999], [1000, 1999], [2000, 2999]]);
  });

  it('um lote menor que o teto encerra na primeira pagina', async () => {
    mockLotes.value = [{ data: lote(42), error: null }];
    const r = await fetchReportOrders(new Date('2026-01-01T00:00:00Z'), new Date('2026-01-31T23:59:59Z'));
    expect(r).toHaveLength(42);
    expect(mockCalls.filter(c => c.metodo === 'range')).toHaveLength(1);
  });

  it('erro do PostgREST propaga em vez de devolver relatorio vazio', async () => {
    mockLotes.value = [{ data: null, error: new Error('boom') }];
    await expect(fetchReportOrders(new Date(), new Date())).rejects.toThrow('boom');
  });
});