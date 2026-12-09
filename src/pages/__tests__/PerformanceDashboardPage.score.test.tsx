import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render as rtlRender, screen } from '@testing-library/react';
import { TooltipProvider } from '@/components/ui/tooltip';

let metrics: Record<string, unknown> = {};

vi.mock('@/utils/webVitals', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/utils/webVitals')>();
  return { ...actual, useWebVitals: () => metrics };
});

// A secao de producao consulta o banco por uma RPC; o teste e sobre o score da
// sessao atual, entao o historico entra vazio e sem rede.
vi.mock('@/hooks/useWebVitalsSummary', () => ({
  useWebVitalsSummary: () => ({
    data: [],
    isLoading: false,
    isError: false,
    error: null,
    refetch: vi.fn(),
    isFetching: false,
  }),
}));

vi.mock('@/components/layout/AppLayout', () => ({
  AppLayout: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

import { calculatePerformanceScore } from '@/utils/webVitals';
import { PerformanceDashboardPage } from '@/pages/PerformanceDashboardPage';

beforeEach(() => {
  metrics = {};
});

const render = (ui: React.ReactElement) => rtlRender(<TooltipProvider>{ui}</TooltipProvider>);

describe('PerformanceDashboardPage — estado sem métricas', () => {
  it('sem métricas não mostra nota zero nem "Ruim"', () => {
    render(<PerformanceDashboardPage />);
    const card = screen.getByText('Score de Performance').closest('div[class*="glass-card"], div.rounded-xl, div') as HTMLElement;
    expect(screen.queryByText('Ruim')).toBeNull();
    expect(screen.queryByText('Excelente')).toBeNull();
    expect(screen.getAllByText('Aguardando coleta').length).toBeGreaterThan(0);
    expect(card.textContent).not.toContain('0');
  });

  it('com métricas coletadas mostra o score calculado', () => {
    metrics = {
      LCP: { name: 'LCP', value: 1000, rating: 'good', navigationType: 'navigate' },
      INP: { name: 'INP', value: 100, rating: 'good', navigationType: 'navigate' },
      CLS: { name: 'CLS', value: 0.01, rating: 'good', navigationType: 'navigate' },
      FCP: { name: 'FCP', value: 800, rating: 'good', navigationType: 'navigate' },
      TTFB: { name: 'TTFB', value: 200, rating: 'good', navigationType: 'navigate' },
    };
    render(<PerformanceDashboardPage />);
    expect(screen.queryByText('Aguardando coleta')).toBeNull();
    expect(calculatePerformanceScore(metrics as never)).toBe(100);
    expect(screen.getAllByText('Excelente').length).toBeGreaterThan(0);
  });
});