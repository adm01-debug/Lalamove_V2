/**
 * Metricas de Entregas e Mapa de Calor: a tela tem de mostrar os mesmos numeros
 * pela RPC e pelo calculo no navegador (usado enquanto a migration nao esta
 * aplicada). O bloco `rpc` do fixture e o que o Postgres devolve para as mesmas
 * linhas — conferido por supabase/tests/agregados_de_entrega.test.sql.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createElement, type ReactNode } from 'react';
import { useDeliveryMetrics, useDriverDeliveryStats } from '../useDeliveryMetrics';
import { useDeliveryHeatmapData } from '../useDeliveryHeatmapData';
import fixture from '../../../supabase/tests/fixtures/agregados_de_entrega.json';

// `p_hoje` e a meia-noite local; o fixture foi gerado em UTC.
process.env.TZ = 'UTC';

const banco = vi.hoisted(() => ({
  erroDaRpc: null as { code: string } | null,
  rpc: [] as [string, unknown][],
  tabelasLidas: [] as string[],
}));

vi.mock('@/integrations/supabase/client', async () => {
  const { default: f } = await import('../../../supabase/tests/fixtures/agregados_de_entrega.json');
  type Linha = Record<string, unknown>;

  /** Imita o que os tres hooks usam do PostgREST: filtros, projecao e range. */
  function consulta(tabela: string) {
    banco.tabelasLidas.push(tabela);
    let linhas = (tabela === 'drivers' ? f.drivers : f.orders) as unknown as Linha[];
    let colunas = '';
    let faixa: [number, number] | null = null;
    const q = {
      select: (c: string) => { colunas = c; return q; },
      gte: (col: string, v: string) => {
        linhas = linhas.filter((l) => new Date(l[col] as string) >= new Date(v));
        return q;
      },
      not: (col: string) => { linhas = linhas.filter((l) => l[col] !== null); return q; },
      order: () => q,
      range: (de: number, ate: number) => { faixa = [de, ate]; return q; },
      then: (resolve: (v: unknown) => unknown) => {
        const nomes = colunas.split(',').map((c) => c.trim());
        const data = linhas
          .slice(faixa?.[0] ?? 0, faixa ? faixa[1] + 1 : undefined)
          .map((l) => Object.fromEntries(nomes.map((n) => [n, l[n]])));
        return Promise.resolve({ data, error: null, count: linhas.length }).then(resolve);
      },
    };
    return q;
  }

  return {
    supabase: {
      from: consulta,
      rpc: (nome: string, args?: unknown) => {
        banco.rpc.push([nome, args ?? null]);
        return Promise.resolve(
          banco.erroDaRpc
            ? { data: null, error: banco.erroDaRpc }
            : { data: (f.rpc as Record<string, unknown>)[nome], error: null },
        );
      },
    },
  };
});

async function rodar<T>(hook: () => { data?: T; isSuccess: boolean; isError: boolean }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client: qc }, children);
  // `waitFor` adianta o relogio falso; cada leitura parte do mesmo instante.
  vi.setSystemTime(new Date(fixture.agora));
  const { result } = renderHook(hook, { wrapper });
  await vi.waitFor(() => expect(result.current.isSuccess || result.current.isError).toBe(true));
  return result.current;
}

/** Os dois caminhos sobre as mesmas linhas. */
async function compararCaminhos<T>(hook: () => { data?: T; isSuccess: boolean; isError: boolean }) {
  banco.erroDaRpc = null;
  banco.tabelasLidas.length = 0;
  const comRpc = (await rodar(hook)).data as T;
  const tabelasComRpc = [...banco.tabelasLidas];

  banco.erroDaRpc = { code: 'PGRST202' };
  const semRpc = (await rodar(hook)).data as T;
  return { comRpc, semRpc, tabelasComRpc };
}

describe('paridade entre as RPCs de agregados e o calculo no navegador', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    banco.rpc.length = 0;
  });
  afterEach(() => vi.useRealTimers());

  it('cartoes e graficos de Metricas de Entregas', async () => {
    const { comRpc, semRpc, tabelasComRpc } = await compararCaminhos(() => useDeliveryMetrics());

    const { avgDeliveryTimeMinutes: mediaRpc, ...restoRpc } = comRpc!;
    const { avgDeliveryTimeMinutes: media, ...resto } = semRpc!;
    expect(restoRpc).toEqual(resto);
    expect(mediaRpc).toBeCloseTo(media, 9);
    expect(resto.totalOrders).toBe(26);
    expect(resto.todayOrders).toBe(4);
    // Inclui QUOTED, ASSIGNING_DRIVER e DELIVERING (vocabulario de status).
    expect(resto.pendingOrders).toBe(10);
    expect(tabelasComRpc).toEqual([]);
    expect(banco.rpc[0]).toEqual(['get_metricas_de_entrega', fixture.chamadas.get_metricas_de_entrega]);
  });

  it('desempenho por motorista sobre todo o historico', async () => {
    const { comRpc, semRpc, tabelasComRpc } = await compararCaminhos(() => useDriverDeliveryStats());

    expect(comRpc!.map((s) => s.driverName)).toEqual(['Motorista A', 'Motorista B']);
    expect(comRpc!.length).toBe(semRpc!.length);
    comRpc!.forEach((s, i) => {
      const { avgDeliveryTimeMinutes: mediaRpc, ...restoRpc } = s;
      const { avgDeliveryTimeMinutes: media, ...resto } = semRpc![i];
      expect(restoRpc).toEqual(resto);
      expect(mediaRpc).toBeCloseTo(media, 9);
    });
    // Os pedidos nao sao mais baixados; so o cadastro dos motoristas.
    expect(tabelasComRpc).toEqual(['drivers']);
  });

  it('mapa de calor', async () => {
    const { comRpc, semRpc, tabelasComRpc } = await compararCaminhos(() => useDeliveryHeatmapData(30));

    expect(comRpc).toEqual(semRpc);
    // -25.4321 e -25.43214 caem no mesmo balde de 3 casas.
    expect(comRpc!.deliveryPoints.map((p) => p.weight)).toEqual([3, 3]);
    expect(tabelasComRpc).toEqual([]);
    expect(banco.rpc[0]).toEqual(['get_mapa_de_calor_de_entregas', fixture.chamadas.get_mapa_de_calor_de_entregas]);
  });

  it('erro da RPC que nao seja "funcao ausente" aparece na tela', async () => {
    banco.erroDaRpc = { code: '57014' };
    banco.tabelasLidas.length = 0;
    expect((await rodar(() => useDeliveryMetrics())).isError).toBe(true);
    expect((await rodar(() => useDeliveryHeatmapData(30))).isError).toBe(true);
    expect((await rodar(() => useDriverDeliveryStats())).isError).toBe(true);
    expect(banco.tabelasLidas).toEqual(['drivers']);
  });
});
