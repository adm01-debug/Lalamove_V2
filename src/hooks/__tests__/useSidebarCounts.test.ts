import { describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { badgeCount } from '@/hooks/useSidebarCounts';

describe('badgeCount (M-066)', () => {
  it('devolve a contagem real quando a consulta deu certo', () => {
    expect(badgeCount({ data: 7, isError: false })).toBe(7);
  });

  it('zero real continua sendo zero, nao vira "indisponivel"', () => {
    expect(badgeCount({ data: 0, isError: false })).toBe(0);
  });

  it('falha na consulta nao vira zero: o badge some', () => {
    expect(badgeCount({ data: undefined, isError: true })).toBeNull();
  });

  it('falha mesmo com contagem velha em cache nao exibe o numero', () => {
    expect(badgeCount({ data: 5, isError: true })).toBeNull();
  });

  it('banco sem informar count nao afirma zero', () => {
    expect(badgeCount({ data: undefined, isError: false })).toBeNull();
  });
});

describe('QA-214 — refetchCounts estavel e invalida por queryKey', () => {
  // Antes: refetchCounts dependia do array `results` do useQueries, que muda a cada
  // render. O efeito de useSidebarCountsRealtime depende de onUpdate, entao o canal
  // era removido e reassinado a cada render. Agora e um useCallback([queryClient]).
  const fonte = readFileSync(resolve(__dirname, '../useSidebarCounts.ts'), 'utf8');

  it('nao itera sobre o array instavel do useQueries', () => {
    expect(fonte).not.toMatch(/for \(const r of results\) r\.refetch\(\)/);
  });

  it('invalida as tres contagens pelo queryKey', () => {
    expect(fonte).toMatch(/void queryClient\.invalidateQueries\(\{ queryKey: qk\.sidebarCounts\.all\(\) \}\)/);
    expect(fonte).toMatch(/\}, \[queryClient\]\);/);
  });

  it('o renderHook entrega a mesma referencia entre renders', async () => {
    vi.resetModules();
    vi.doMock('@/integrations/supabase/client', () => {
      const builder = {
        select: () => builder,
        eq: () => builder,
        gte: () => builder,
        then: (resolve: (v: { count: number; error: null }) => void) =>
          Promise.resolve({ count: 3, error: null }).then(resolve),
      };
      return { supabase: { from: () => builder } };
    });
    const { useSidebarCounts } = await import('@/hooks/useSidebarCounts');
    const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: ReactNode }) =>
      createElement(QueryClientProvider, { client: cliente }, children);
    const { result, rerender } = renderHook(() => useSidebarCounts(), { wrapper });
    const primeira = result.current.refetchCounts;
    rerender();
    rerender();
    expect(result.current.refetchCounts).toBe(primeira);
    vi.doUnmock('@/integrations/supabase/client');
  });
});
