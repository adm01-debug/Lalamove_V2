import { describe, it, expect, vi, beforeEach } from 'vitest';

// A pagina falsa de 1500 linhas custa ~3s; com a suite inteira em paralelo
// passa dos 5s padrao do vitest.
vi.setConfig({ testTimeout: 20_000 });

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: vi.fn() },
}));

import { supabase } from '@/integrations/supabase/client';

/**
 * Cadeia falsa do query builder: cada metodo devolve o proprio objeto e o
 * `range(from, to)` corta o "banco" falso exatamente como o PostgREST faria.
 */
function fakeDb(total: number) {
  const chamadas: Array<{ from: number; to: number }> = [];
  const todas = Array.from({ length: total }, (_, i) => ({ id: `id-${i}`, created_at: '2026-03-15T08:00:00Z' }));

  const build = () => {
    let from = 0;
    let to = total - 1;
    const self: Record<string, unknown> = {};
    for (const m of ['select', 'gte', 'lte', 'order']) self[m] = vi.fn().mockReturnValue(self);
    self.range = vi.fn().mockImplementation((f: number, t: number) => {
      from = f;
      to = t;
      return self;
    });
    Object.defineProperty(self, Symbol.toStringTag, { value: 'Promise' });
    self.then = vi.fn().mockImplementation((resolve: (v: unknown) => void) =>
      Promise.resolve({ data: todas.slice(from, to + 1), error: null })
        .then((r) => {
          chamadas.push({ from, to });
          return r;
        })
        .then(resolve)
    );
    return self;
  };

  return { build, chamadas };
}

describe('fetchPeriodRange (etapa 217)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('busca os 1500 registros do periodo, nao so a primeira pagina de 1000', async () => {
    const db = fakeDb(1500);
    (supabase.from as ReturnType<typeof vi.fn>).mockImplementation(() => db.build());

    const { fetchPeriodRange } = await import('../useAdvancedReports');
    const rows = await fetchPeriodRange('2026-01-01T00:00:00Z', '2026-12-31T23:59:59Z');

    expect(rows).toHaveLength(1500);
    expect(db.chamadas).toEqual([
      { from: 0, to: 999 },
      { from: 1000, to: 1999 },
    ]);
  });

  it('para na primeira pagina quando o periodo cabe nela', async () => {
    const db = fakeDb(40);
    (supabase.from as ReturnType<typeof vi.fn>).mockImplementation(() => db.build());

    const { fetchPeriodRange } = await import('../useAdvancedReports');
    const rows = await fetchPeriodRange('2026-01-01T00:00:00Z', '2026-12-31T23:59:59Z');

    expect(rows).toHaveLength(40);
    expect(db.chamadas).toHaveLength(1);
  });

  it('ordena por created_at e desempata por id, para a fatia nao mudar entre recargas', async () => {
    const db = fakeDb(1);
    const chain = db.build();
    (supabase.from as ReturnType<typeof vi.fn>).mockImplementation(() => chain);

    const { fetchPeriodRange } = await import('../useAdvancedReports');
    await fetchPeriodRange('2026-01-01T00:00:00Z', '2026-12-31T23:59:59Z');

    const ordens = (chain.order as ReturnType<typeof vi.fn>).mock.calls.map((c) => c[0]);
    expect(ordens).toEqual(['created_at', 'id']);
  });

  it('propaga o erro da consulta em vez de devolver lista vazia', async () => {
    const chain: Record<string, unknown> = {};
    for (const m of ['select', 'gte', 'lte', 'order', 'range']) chain[m] = vi.fn().mockReturnValue(chain);
    Object.defineProperty(chain, Symbol.toStringTag, { value: 'Promise' });
    chain.then = vi.fn().mockImplementation((resolve: (v: unknown) => void) =>
      Promise.resolve({ data: null, error: new Error('boom') }).then(resolve)
    );
    (supabase.from as ReturnType<typeof vi.fn>).mockImplementation(() => chain);

    const { fetchPeriodRange } = await import('../useAdvancedReports');
    await expect(fetchPeriodRange('2026-01-01T00:00:00Z', '2026-12-31T23:59:59Z')).rejects.toThrow('boom');
  });

  it('avisa quando o periodo passa do teto de paginas em vez de devolver fatia silenciosa', async () => {
    const chain: Record<string, unknown> = {};
    for (const m of ['select', 'gte', 'lte', 'order', 'range']) chain[m] = vi.fn().mockReturnValue(chain);
    Object.defineProperty(chain, Symbol.toStringTag, { value: 'Promise' });
    // Toda pagina volta cheia (1000 linhas): o periodo tem mais do que MAX_PAGES lotes.
    chain.then = vi.fn().mockImplementation((resolve: (v: unknown) => void) =>
      Promise.resolve({ data: Array.from({ length: 1000 }, (_, i) => ({ id: `o${i}` })), error: null }).then(resolve)
    );
    (supabase.from as ReturnType<typeof vi.fn>).mockImplementation(() => chain);

    const { fetchPeriodRange } = await import('../useAdvancedReports');
    await expect(fetchPeriodRange('2026-01-01T00:00:00Z', '2026-12-31T23:59:59Z')).rejects.toThrow(
      /mais de 20\.000 pedidos/
    );
    expect(chain.range).toHaveBeenCalledTimes(20);
  });
});