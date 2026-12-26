import { describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createElement, type ReactNode } from 'react';
import {
  analyticsChange,
  calcChangePercent,
  previousWindow,
  useAnalyticsData,
} from '@/hooks/useAnalyticsData';

const filtros = vi.hoisted(() => [] as unknown[][]);

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: () => {
      const q: Record<string, unknown> = {};
      for (const m of ['select', 'gte', 'lte', 'order', 'limit']) q[m] = () => q;
      q.in = (...args: unknown[]) => {
        filtros.push(args);
        return q;
      };
      q.then = (res: (v: unknown) => unknown) =>
        Promise.resolve({ data: [], count: 0, error: null }).then(res);
      return q;
    },
  },
}));

describe('useAnalyticsData — recorte por status', () => {
  it('conta em andamento e pendentes pelo vocabulario unico', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
    const wrapper = ({ children }: { children: ReactNode }) =>
      createElement(QueryClientProvider, { client }, children);

    const { result } = renderHook(() => useAnalyticsData(7), { wrapper });
    await vi.waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(filtros).toContainEqual(['status', ['MATCHED', 'ON_GOING', 'PICKED_UP', 'DELIVERING']]);
    expect(filtros).toContainEqual(['status', ['PENDING', 'QUOTED', 'ASSIGNING_DRIVER']]);
  });
});

describe('analyticsChange (A-059)', () => {
  it('nao devolve variacao inventada: sem base de comparacao = null', () => {
    expect(analyticsChange(0, 0)).toBeNull();
  });

  it('pedidos subindo 25%', () => {
    expect(analyticsChange(50, 40)).toBe(25);
  });

  it('alertas caindo pela metade', () => {
    expect(analyticsChange(10, 20)).toBe(-50);
  });

  it('varia direcao conforme o dado, nao por constante', () => {
    expect(analyticsChange(8, 10)).toBe(-20);
    expect(analyticsChange(12, 10)).toBe(20);
  });

  it('saiu do zero = 100%', () => {
    expect(analyticsChange(7, 0)).toBe(100);
  });

  it('zerou = -100%', () => {
    expect(analyticsChange(0, 9)).toBe(-100);
  });
});

describe('calcChangePercent', () => {
  it('arredonda para inteiro', () => {
    expect(calcChangePercent(11, 9)).toBe(22);
  });
});

describe('previousWindow (A-059 ajuste do revisor)', () => {
  const now = new Date(2026, 10, 29, 15, 30); // 29/11/2026 15:30 local

  it('7 dias: anterior termina no instante antes da atual comecar', () => {
    const { prevEndDate } = previousWindow(7, now);
    const currStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6).getTime();
    expect(new Date(prevEndDate).getTime()).toBe(currStart - 1);
  });

  it('as duas janelas nao se sobrepoem na borda', () => {
    const { prevEndDate } = previousWindow(30, now);
    const currStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29).getTime();
    expect(new Date(prevEndDate).getTime()).toBeLessThan(currStart);
  });

  it('janela anterior cobre o mesmo numero de dias', () => {
    const { prevStartDate, prevEndDate } = previousWindow(7, now);
    const days = (new Date(prevEndDate).getTime() - new Date(prevStartDate).getTime()) / 86400000;
    expect(days).toBeGreaterThan(6.9);
    expect(days).toBeLessThan(7.1);
  });
});
