import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// Etapa 163: `BulkActions`, `SelectionCheckbox` e `SelectAllHeader` existiam
// completos em components/drivers/BulkActions.tsx e nunca eram usados pela
// pagina -- selecao em massa era codigo morto. Este teste garante que ligou.

const { mockDrivers, approveSpy, restaurarSpy, undoRegistrado } = vi.hoisted(() => ({
  mockDrivers: vi.fn(),
  approveSpy: vi.fn().mockResolvedValue(undefined),
  restaurarSpy: vi.fn().mockResolvedValue(undefined),
  undoRegistrado: { fn: null as null | (() => Promise<void>) },
}));

vi.mock('@/hooks/useDrivers', () => ({
  useDrivers: mockDrivers,
  // O modal de perfil reconsulta o motorista por `['driver', id]`; na lista o teste
  // so precisa que o hook exista e nao devolva nada.
  useDriver: () => ({ data: undefined }),
  useApproveDriver: () => ({ mutateAsync: approveSpy, isPending: false }),
  useBlockDriver: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useAddToWhitelist: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useAddToBlacklist: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useRemoveFromWhitelist: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useRemoveFromBlacklist: () => ({ mutateAsync: vi.fn(), isPending: false }),
  restaurarEstadoMotorista: restaurarSpy,
}));

// A pagina consulta o papel para decidir se oferece "Editar dados" (RLS de UPDATE
// em drivers e de manager/admin); aqui basta nao ter papel nenhum.
vi.mock('@/hooks/usePermissions', () => ({
  usePermissions: () => ({ hasRole: () => false, isAdmin: () => false, isLoading: false }),
}));

vi.mock('@/hooks/useGlobalUndo', () => ({
  showUndoToast: (_id: string, _msg: string, fn: () => Promise<void>) => { undoRegistrado.fn = fn; },
}));

vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: vi.fn() } }));
// O sonner exporta `toast` como funcao com metodos; o desfazer em lote usa
// os dois formatos. Faltava o `dismiss`, que showUndoToast chama.
vi.mock('sonner', () => {
  const toast = Object.assign(vi.fn(), {
    success: vi.fn(),
    warning: vi.fn(),
    error: vi.fn(),
    dismiss: vi.fn(),
  });
  return { toast };
});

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

/** Clica no "Aprovar" da barra de acoes (nao no menu de cada card). */
async function aprovarEmMassa() {
  montar();
  await screen.findByText('Ana Souza');
  fireEvent.click(
    document.querySelector('[class*="rounded-xl"] [role="checkbox"]') as HTMLElement,
  );
  await waitFor(() => expect(screen.getByText(/de 2 selecionados/)).toBeTruthy());
  const barra = screen.getAllByText('Aprovar')
    .map(el => el.closest('button')?.parentElement?.parentElement)
    .find(el => el && /selecionado/i.test(el.textContent ?? '')) as HTMLElement;
  const botaoAprovar = Array.from(barra.querySelectorAll('button'))
    .find(b => /aprovar/i.test(b.textContent ?? ''));
  fireEvent.click(botaoAprovar!);
}

describe('DriversPage — acao em massa', () => {
  beforeEach(() => {
    undoRegistrado.fn = null;
    restaurarSpy.mockClear();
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

  it('a barra de acoes nao oferece exportar motoristas (E167)', async () => {
    montar();
    await screen.findByText('Ana Souza');
    fireEvent.click(
      document.querySelector('[class*="rounded-xl"] [role="checkbox"]') as HTMLElement,
    );
    await waitFor(() => expect(screen.getByText(/de 2 selecionados/)).toBeTruthy());
    expect(screen.queryByRole('button', { name: /exportar/i })).toBeNull();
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

  it('desfazer devolve cada motorista ao estado anterior (etapa 152)', async () => {
    await aprovarEmMassa();
    await waitFor(() => expect(approveSpy).toHaveBeenCalledTimes(2));

    // Sem a selecao, um lote de 60 motoristas nao teria volta.
    await waitFor(() => expect(undoRegistrado.fn).not.toBeNull());
    await undoRegistrado.fn!();

    expect(restaurarSpy).toHaveBeenCalledTimes(2);
    const ids = restaurarSpy.mock.calls.map(c => (c[0] as { id: string }).id).sort();
    expect(ids).toEqual(['d1', 'd2']);
  });
});

describe('DriversPage — busca com debounce (etapa 534)', () => {
  beforeEach(() => {
    undoRegistrado.fn = null;
    restaurarSpy.mockClear();
    approveSpy.mockClear();
    mockDrivers.mockReturnValue({
      data: [driver('d1', 'Ana Souza'), driver('d2', 'Bruno Lima')],
      isLoading: false,
      error: null,
      isFetching: false,
      refetch: vi.fn(),
    });
  });

  it('so filtra depois que o usuario para de digitar', async () => {
    montar();
    await screen.findByText('Ana Souza');
    const campo = screen.getByPlaceholderText(/Buscar por nome/) as HTMLInputElement;

    fireEvent.change(campo, { target: { value: 'Ana' } });
    // O input responde na hora, mas a lista so muda depois do debounce.
    expect(campo.value).toBe('Ana');
    expect(screen.getByText('Bruno Lima')).toBeTruthy();

    await waitFor(() => expect(screen.queryByText('Bruno Lima')).toBeNull(), { timeout: 2000 });
    expect(screen.getByText('Ana Souza')).toBeTruthy();
  });
});
