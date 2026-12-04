import { render, screen } from '@testing-library/react';
import { fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mockAllPermissions = [
  { id: 'p-view', name: 'orders.view', module: 'orders', description: 'Ver pedidos', action: 'view' },
  { id: 'p-delete', name: 'orders.delete', module: 'orders', description: 'Excluir pedidos', action: 'delete' },
];
const mockRolePermissions = [
  { role: 'viewer', permission_id: 'p-view' },
  { role: 'admin', permission_id: 'p-view' },
  { role: 'admin', permission_id: 'p-delete' },
];

vi.mock('@/hooks/usePermissions', () => ({
  usePermissions: () => ({
    allPermissions: mockAllPermissions,
    rolePermissions: mockRolePermissions,
    hasPermission: () => true,
    hasRole: () => true,
    canAccess: () => true,
  }),
}));

vi.mock('@/hooks/useRole', () => ({
  useRole: () => ({
    rolesSummary: [{ role: 'viewer', users: [], count: 0 }, { role: 'admin', users: [], count: 0 }],
    roleStats: {},
    allUserRoles: [],
    updateUserRole: vi.fn(),
    isUpdating: false,
    isLoading: false,
    isError: false,
    error: null,
    refetch: vi.fn(),
  }),
}));

import RolesPage from '../RolesPage';

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter><RolesPage /></MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('RolesPage - aba Permissoes por papel (etapa 285)', () => {
  it('Visualizador nao aparece com permissao de excluir concedida', async () => {
    renderPage();
    fireEvent.mouseDown(await screen.findByRole('tab', { name: 'Permissões' }));
    fireEvent.click(screen.getAllByText('Visualizador', { selector: 'p' })[0].closest('.glass-card')!);

    expect((await screen.findByTestId('perm-p-view')).dataset.concedida).toBe('sim');
    expect(screen.getByTestId('perm-p-delete').dataset.concedida).toBe('nao');
  });

  it('Administrador aparece com as duas concedidas', async () => {
    renderPage();
    fireEvent.mouseDown(await screen.findByRole('tab', { name: 'Permissões' }));
    fireEvent.click(screen.getAllByText('Administrador', { selector: 'p' })[0].closest('.glass-card')!);

    expect((await screen.findByTestId('perm-p-view')).dataset.concedida).toBe('sim');
    expect(screen.getByTestId('perm-p-delete').dataset.concedida).toBe('sim');
  });
});
