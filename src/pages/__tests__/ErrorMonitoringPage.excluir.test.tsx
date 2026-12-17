import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

/**
 * `useDeleteErrorLog` existia desde o commit inicial e nenhuma tela o chamava:
 * nao havia como apagar um registro de erro pela interface. O botao entrou no
 * `ErrorRow`, atras do gate de admin — a policy "Admins can delete error logs"
 * (migration 20260306010726) so deixa admin apagar, e a rota e de manager.
 */
const deleteMutate = vi.fn();
const isAdminMock = vi.fn();

vi.mock('@/hooks/useErrorLogs', () => ({
  useErrorLogs: () => ({
    data: [
      {
        id: 'err-1',
        error_name: 'TypeError',
        error_message: 'x is not a function',
        severity: 'error',
        source: 'unhandled-error',
        occurrence_count: 3,
        resolved: false,
        last_seen_at: '2026-12-17T00:00:00Z',
        first_seen_at: '2026-12-16T00:00:00Z',
        url: null,
        app_version: null,
        stack_trace: null,
        component_stack: null,
        user_agent: null,
        build_id: null,
        user_id: null,
        resolved_at: null,
        created_at: '2026-12-16T00:00:00Z',
        route: null,
        metadata: null,
      },
    ],
    isLoading: false,
    refetch: vi.fn(),
    error: null,
  }),
  useResolveError: () => ({ mutate: vi.fn(), isPending: false }),
  useErrorStats: () => ({ data: undefined, isLoading: false, error: null }),
  useDeleteErrorLog: () => ({ mutate: deleteMutate, isPending: false }),
}));

vi.mock('@/hooks/usePermissions', () => ({
  usePermissions: () => ({ isAdmin: isAdminMock }),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: vi.fn(), channel: vi.fn(), removeChannel: vi.fn() },
}));

vi.mock('sonner', () => ({
  toast: Object.assign(vi.fn(), { info: vi.fn(), success: vi.fn(), error: vi.fn() }),
}));

import ErrorMonitoringPage from '../ErrorMonitoringPage';

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <ErrorMonitoringPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('ErrorMonitoringPage — excluir registro de erro', () => {
  beforeEach(() => {
    deleteMutate.mockReset();
    isAdminMock.mockReset();
  });

  it('sem papel de admin o botao de excluir nao aparece', () => {
    isAdminMock.mockReturnValue(false);
    renderPage();
    expect(screen.queryByLabelText('Excluir TypeError')).toBeNull();
  });

  it('admin confirma no dialogo e a exclusao vai com o id do registro', () => {
    isAdminMock.mockReturnValue(true);
    renderPage();

    fireEvent.click(screen.getByLabelText('Excluir TypeError'));
    expect(screen.getByText('Excluir registro de erro')).toBeTruthy();
    expect(screen.getByText(/3 ocorrencias agrupadas/u)).toBeTruthy();
    expect(deleteMutate).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Excluir' }));
    expect(deleteMutate).toHaveBeenCalledTimes(1);
    expect(deleteMutate.mock.calls[0][0]).toBe('err-1');
  });
});
