// Etapa 250 (M-126): o termo de busca nao pode quebrar a sintaxe do filtro do PostgREST.
// Etapa QA-215: contadores exatos e agregados paginados em useErrorStats.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createElement } from 'react';

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: vi.fn() },
}));

import { sanitizeSearchTerm, useErrorStats } from '../useErrorLogs';
import { supabase } from '@/integrations/supabase/client';

// Reproduz o filtro montado em useErrorLogs.ts e verifica que ele nao tem
// nenhum caractere estrutural fora dos separadores esperados.
function filtro(termo: string): string {
  const t = sanitizeSearchTerm(termo);
  return `(error_name.ilike.%${t}%,error_message.ilike.%${t}%)`;
}

describe('etapa 250 — saneamento do termo de busca', () => {
  it('virgula nao cria uma condicao extra', () => {
    const f = filtro('timeout, retry');
    // exatamente uma virgula: a que separa as duas colunas
    expect(f.split(',').length).toBe(2);
    expect(f).not.toContain('timeout,');
  });

  it('parenteses de mensagem de erro nao fecham o grupo', () => {
    const f = filtro('Error (500)');
    // o primeiro ')' precisa ser o que fecha o grupo inteiro, no fim
    expect(f.indexOf(')')).toBe(f.length - 1);
    expect(f).not.toContain('(500)');
  });

  it('mantem termo comum intacto', () => {
    expect(filtro('timeout')).toBe('(error_name.ilike.%timeout%,error_message.ilike.%timeout%)');
  });

  it('aspas e barra invertida saem do filtro', () => {
    const f = filtro('say "hi" \\ ok');
    expect(f).not.toContain('"');
    expect(f).not.toContain('\\');
  });

  it('nao inventa condicao quando o termo e so pontuacao', () => {
    const f = filtro('(),,');
    // sobra curinga neutro (%%), nenhum separador de condicao
    expect(f.split(',').length).toBe(2);
    expect(f).toMatch(/^\(error_name\.ilike\.%+,error_message\.ilike\.%+\)$/);
  });
});

describe('qa-215 — contadores exatos em useErrorStats', () => {
  beforeEach(() => vi.clearAllMocks());

  function wrapper() {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0 } },
    });
    return ({ children }: { children: React.ReactNode }) =>
      createElement(QueryClientProvider, { client: queryClient }, children);
  }

  /**
   * `paginas` responde as chamadas de range; `contagens` responde as chamadas de
   * head/count, na ordem em que useErrorStats dispara o Promise.all.
   */
  function mockFrom(paginas: unknown[][], contagens: number[]) {
    let pagina = 0;
    let contagem = 0;
    vi.mocked(supabase.from).mockImplementation(() => {
      const builder: Record<string, unknown> = {};
      let consultaDeContagem = false;
      const encadeavel = vi.fn().mockReturnValue(builder);
      for (const m of ['eq', 'gt', 'order', 'range']) builder[m] = encadeavel;
      builder.select = vi.fn((_cols: string, opts?: { count?: string; head?: boolean }) => {
        consultaDeContagem = Boolean(opts?.head);
        return builder;
      });
      builder.then = (ok: (v: unknown) => void, fail: (e: unknown) => void) => {
        const valor = consultaDeContagem
          ? { count: contagens[contagem++], error: null }
          : { data: paginas[pagina++] ?? [], error: null };
        return Promise.resolve(valor).then(ok, fail);
      };
      return builder as never;
    });
  }

  it('total vem do count do banco, nao do numero de linhas baixadas', async () => {
    mockFrom(
      [[{ severity: 'error', resolved: false, occurrence_count: 1, source: 'app', last_seen_at: new Date().toISOString() }]],
      [1500, 42, 7, 20, 300],
    );
    const { result } = renderHook(() => useErrorStats(), { wrapper: wrapper() });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.total).toBe(1500);
    expect(result.current.data?.unresolved).toBe(42);
    expect(result.current.data?.critical).toBe(7);
    expect(result.current.data?.last24hCount).toBe(20);
    expect(result.current.data?.last7dCount).toBe(300);
  });

  it('pagina os agregados de 1000 em 1000', async () => {
    const cheia = Array.from({ length: 1000 }, () => ({
      severity: 'error',
      resolved: false,
      occurrence_count: 1,
      source: 'app',
      last_seen_at: new Date().toISOString(),
    }));
    const ultima = [
      { severity: 'critical', resolved: false, occurrence_count: 3, source: 'edge', last_seen_at: new Date().toISOString() },
    ];
    mockFrom([cheia, ultima], [1001, 1001, 1, 1001, 1001]);
    const { result } = renderHook(() => useErrorStats(), { wrapper: wrapper() });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.totalOccurrences).toBe(1003);
    expect(result.current.data?.bySource).toEqual({ app: 1000, edge: 1 });
    expect(result.current.data?.bySeverity).toEqual({ error: 1000, critical: 1 });
  });
});