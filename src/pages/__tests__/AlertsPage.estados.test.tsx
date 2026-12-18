import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

/** Etapa 184: a tela de alertas precisa de estado de carga, erro e vazio visiveis. */
const useActiveAlertsMock = vi.fn();

vi.mock('@/hooks/useActiveAlerts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/hooks/useActiveAlerts')>();
  return {
    ...actual,
    useActiveAlerts: () => useActiveAlertsMock(),
    useAlertActions: () => ({
    acknowledgeMutation: { mutate: vi.fn(), isPending: false },
    dismissMutation: { mutate: vi.fn(), isPending: false },
    markAsReadMutation: { mutate: vi.fn(), isPending: false },
    markAllAsReadMutation: { mutate: vi.fn(), isPending: false },
    }),
  };
});

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: vi.fn(), channel: vi.fn(), removeChannel: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: Object.assign(vi.fn(), { info: vi.fn(), success: vi.fn(), error: vi.fn() }) }));

import { AlertsPage } from '../AlertsPage';

function renderizar() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/alerts']}>
        <AlertsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('AlertsPage — estados de carga (etapa 184)', () => {
  beforeEach(() => useActiveAlertsMock.mockReset());

  it('mostra o indicador de carga', () => {
    useActiveAlertsMock.mockReturnValue({
      data: undefined, isLoading: true, isFetching: true, isError: false, refetch: vi.fn(),
    });
    const { container } = renderizar();
    expect(container.querySelector('.animate-spin')).not.toBeNull();
  });

  it('mostra o erro com opcao de recarregar', () => {
    const refetch = vi.fn();
    useActiveAlertsMock.mockReturnValue({
      data: [], isLoading: false, isFetching: false, isError: true, refetch,
    });
    renderizar();
    expect(screen.getByText('Não foi possível carregar os alertas.')).toBeTruthy();
  });

  it('mostra o vazio quando nao ha alerta', () => {
    useActiveAlertsMock.mockReturnValue({
      data: [], isLoading: false, isFetching: false, isError: false, refetch: vi.fn(),
    });
    renderizar();
    expect(screen.getByText('Nenhum alerta nesta categoria')).toBeTruthy();
  });
});
