import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

/** Etapa 184: fila de aprovacao precisa mostrar carga, erro e vazio. */
const usePendingApprovalsMock = vi.fn();

vi.mock('@/hooks/usePendingApprovals', async () => {
  const real = await vi.importActual<Record<string, unknown>>('@/hooks/usePendingApprovals');
  return {
    ...real,
    usePendingApprovals: (...a: unknown[]) => usePendingApprovalsMock(...a),
    useApprovalActions: () => ({
      approveMutation: { mutate: vi.fn(), isPending: false },
      rejectMutation: { mutate: vi.fn(), isPending: false },
      whitelistMutation: { mutate: vi.fn(), isPending: false },
      blacklistMutation: { mutate: vi.fn(), isPending: false },
    }),
  };
});

vi.mock('@/hooks/useAchievementsSystem', () => ({
  useApprovalAchievements: () => ({ data: [] }),
  AchievementPoints: () => <span data-testid="placar-conquistas">0 pts</span>,
}));
vi.mock('@/hooks/useApprovalRealtime', () => ({ useApprovalRealtime: () => undefined }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: vi.fn(), channel: vi.fn(), removeChannel: vi.fn() },
}));
vi.mock('sonner', () => ({ toast: Object.assign(vi.fn(), { info: vi.fn(), success: vi.fn(), error: vi.fn() }) }));

import { ApprovalsPage } from '../ApprovalsPage';

function renderizar() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/approvals']}>
        <ApprovalsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('ApprovalsPage — estados de carga (etapa 184)', () => {
  beforeEach(() => usePendingApprovalsMock.mockReset());

  it('mostra "Carregando aprovações..." enquanto consulta', () => {
    usePendingApprovalsMock.mockReturnValue({
      data: undefined, isLoading: true, error: null, refetch: vi.fn(), isFetching: true,
    });
    renderizar();
    expect(screen.getByText('Carregando aprovações...')).toBeTruthy();
  });

  it('mostra erro quando a consulta falha', () => {
    usePendingApprovalsMock.mockReturnValue({
      data: undefined, isLoading: false, error: new Error('falhou'), refetch: vi.fn(), isFetching: false,
    });
    renderizar();
    expect(screen.getByText('Erro ao carregar aprovações pendentes')).toBeTruthy();
  });

  it('mostra o vazio quando nao ha pendencia', () => {
    usePendingApprovalsMock.mockReturnValue({
      data: { approvals: [], totalCount: 0, totalPages: 0 },
      isLoading: false, error: null, refetch: vi.fn(), isFetching: false,
    });
    renderizar();
    expect(screen.getByText('Nenhuma aprovação pendente')).toBeTruthy();
  });
});
