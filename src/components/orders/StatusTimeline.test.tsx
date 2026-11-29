import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { StatusTimeline } from './StatusTimeline';

const fromMock = vi.fn();

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: (...a: unknown[]) => fromMock(...a) },
}));

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

function mockHistory(rows: unknown[], error: unknown = null) {
  const chain = {
    select: () => chain,
    eq: () => chain,
    order: () => Promise.resolve({ data: rows, error }),
  };
  fromMock.mockReturnValue(chain);
}

describe('StatusTimeline — falha de leitura nao vira "sem transicoes" (etapa 157)', () => {
  beforeEach(() => fromMock.mockReset());

  it('lista vazia de verdade mostra o estado vazio', async () => {
    mockHistory([]);
    render(<StatusTimeline orderId="ord-1" />, { wrapper });
    await waitFor(() =>
      expect(screen.getByText(/Sem transições registradas ainda/i)).toBeTruthy(),
    );
  });

  it('erro de leitura aparece como erro e nao como lista vazia', async () => {
    mockHistory([], new Error('column lalamove_status_history.notes does not exist'));
    render(<StatusTimeline orderId="ord-1" />, { wrapper });

    await waitFor(() =>
      expect(screen.getByText(/Não foi possível carregar o histórico de status/i)).toBeTruthy(),
    );
    expect(screen.queryByText(/Sem transições registradas ainda/i)).toBeNull();
  });
});
