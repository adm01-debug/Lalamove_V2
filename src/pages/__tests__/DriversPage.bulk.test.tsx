import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// Etapa 163: `BulkActions`, `SelectionCheckbox` e `SelectAllHeader` existiam
// completos em components/drivers/BulkActions.tsx e nunca eram usados pela
// pagina -- selecao em massa era codigo morto. Este teste garante que ligou.

const { mockDrivers, approveSpy } = vi.hoisted(() => ({
  mockDrivers: vi.fn(),
  approveSpy: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/hooks/useDrivers', () => ({
  useDrivers: mockDrivers,
  useApproveDriver: () => ({ mutateAsync: approveSpy, isPending: false }),
  useBlockDriver: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useAddToWhitelist: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useAddToBlacklist: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useRemoveFromWhitelist: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useRemoveFromBlacklist: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), warning: vi.fn(), error: vi.fn() } }));

import { DriversPage } from '../DriversPage';

function driver(id: string, name: string) {
  return {
    id,
    name,
    phone: null,
    vehiclePlate: null,
    photoUrl: null,
    status: 'PENDING_APPROVAL',
    totalDeliveries: 0,
    completedDeliveries: 0,
    incidents: [],
    incidentCount: 0,
    // Os filtros de AdvancedFilters comparam estes campos; sem eles o driver
    // e descartado (`undefined >= 0` e false) e a lista aparece vazia.
    riskScore: 3,
    rating: 4,
    vehicleType: 'MOTO',
    whitelisted: false,
    blacklisted: false,
  };
}

function montar() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <MemoryRouter>
      <QueryClientProvider client={client}>
        <DriversPage />
      </QueryClientProvider>
    </MemoryRouter>,
  );
}

describe('DriversPage — acao em massa', () => {
  beforeEach(() => {
    approveSpy.mockClear();
    mockDrivers.mockReturnValue({
      data: [driver('d1', 'Ana Souza'), driver('d2', 'Bruno Lima')],
      isLoading: false,
      error: null,
      isFetching: false,
      refetch: vi.fn(),
    });
  });

  it('marcar todos seleciona os dois e mostra a barra de acoes', async () => {
    montar();
    await screen.findByText('Ana Souza');
    const selecionarTodos = document.querySelector(
      '[class*="rounded-xl"] [role="checkbox"]',
    ) as HTMLElement | null;
    expect(selecionarTodos).not.toBeNull();
    fireEvent.click(selecionarTodos!);

    await waitFor(() => expect(screen.getByText(/de 2 selecionados/)).toBeTruthy());
    // A barra so aparece com selecao: e o que distingue "ligado" de "import morto".
    expect(screen.getByRole('button', { name: /limpar sele/i })).toBeTruthy();
  });

  it('aprovar em massa chama a mutation uma vez por motorista', async () => {
    montar();
    await screen.findByText('Ana Souza');
    fireEvent.click(
      document.querySelector('[class*="rounded-xl"] [role="checkbox"]') as HTMLElement,
    );
    await waitFor(() => expect(screen.getByText(/de 2 selecionados/)).toBeTruthy());

    // O nome "Aprovar" tambem existe no menu de cada card; a barra de acoes e
    // a unica que mostra quantos estao selecionados ao lado do botao.
    const barra = screen.getAllByText('Aprovar')
      .map(el => el.closest('button')?.parentElement?.parentElement)
      .find(el => el && /selecionado/i.test(el.textContent ?? '')) as HTMLElement;
    const botaoAprovar = Array.from(barra.querySelectorAll('button'))
      .find(b => /aprovar/i.test(b.textContent ?? ''));
    expect(botaoAprovar).toBeTruthy();
    fireEvent.click(botaoAprovar!);

    await waitFor(() => expect(approveSpy).toHaveBeenCalledTimes(2));
    expect(approveSpy.mock.calls.map(c => c[0]).sort()).toEqual(['d1', 'd2']);
  });
});
