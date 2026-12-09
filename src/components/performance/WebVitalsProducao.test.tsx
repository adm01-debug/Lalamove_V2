import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { WebVitalsProducao } from './WebVitalsProducao';

const useWebVitalsSummaryMock = vi.fn();
vi.mock('@/hooks/useWebVitalsSummary', () => ({
  useWebVitalsSummary: (...args: unknown[]) => useWebVitalsSummaryMock(...args),
}));

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

const okBase = { isLoading: false, isError: false, error: null, refetch: vi.fn(), isFetching: false };

describe('WebVitalsProducao', () => {
  beforeEach(() => useWebVitalsSummaryMock.mockReset());

  it('mostra p75 e o total de amostras por metrica', () => {
    useWebVitalsSummaryMock.mockReturnValue({
      ...okBase,
      data: [
        { metric: 'LCP', samples: 120, p50: 1800, p75: 2400, fora_do_bom: 14 },
        { metric: 'CLS', samples: 120, p50: 0.02, p75: 0.04, fora_do_bom: 0 },
      ],
    });
    render(<WebVitalsProducao />, { wrapper });
    expect(screen.getByText('2400ms')).not.toBeNull();
    expect(screen.getByText('0.040')).not.toBeNull();
    expect(screen.getAllByText('Bom')).toHaveLength(2);
  });

  it('classifica p75 acima do limiar bom como "A melhorar"', () => {
    useWebVitalsSummaryMock.mockReturnValue({
      ...okBase,
      data: [{ metric: 'LCP', samples: 50, p50: 3000, p75: 3200, fora_do_bom: 40 }],
    });
    render(<WebVitalsProducao />, { wrapper });
    expect(screen.getByText('A melhorar')).not.toBeNull();
    expect(screen.getByText(/40 fora do bom \(80.0%\)/)).not.toBeNull();
  });

  it('avisa quando o periodo nao tem nenhuma amostra', () => {
    useWebVitalsSummaryMock.mockReturnValue({ ...okBase, data: [] });
    render(<WebVitalsProducao />, { wrapper });
    expect(screen.getByText(/Nenhuma métrica reportada neste período/)).not.toBeNull();
  });

  it('mostra o erro real quando a consulta falha', () => {
    useWebVitalsSummaryMock.mockReturnValue({
      ...okBase,
      isError: true,
      error: new Error('permission denied'),
    });
    render(<WebVitalsProducao />, { wrapper });
    expect(screen.getByText(/Não foi possível carregar o histórico/)).not.toBeNull();
    expect(screen.getByText('permission denied')).not.toBeNull();
  });

  it('pede 24 horas por padrao', () => {
    useWebVitalsSummaryMock.mockReturnValue({ ...okBase, data: [] });
    render(<WebVitalsProducao />, { wrapper });
    expect(useWebVitalsSummaryMock).toHaveBeenCalledWith(24);
  });
});
