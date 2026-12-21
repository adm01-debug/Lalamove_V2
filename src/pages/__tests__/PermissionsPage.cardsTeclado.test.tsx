import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/hooks/usePermissions', () => ({
  usePermissions: () => ({
    allPermissions: [{ id: 'p-view', name: 'orders.view', module: 'orders', description: 'Ver pedidos', action: 'view' }],
    rolePermissions: [],
    hasPermission: () => true,
    hasRole: () => true,
    canAccess: () => true,
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
}));
vi.mock('@/hooks/useFuseSearch', () => ({
  useFuseSearchWithMatches: () => ({ results: [], matches: {} }),
}));
vi.mock('@/components/auth/PermissionGate', () => ({
  PermissionGate: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
vi.mock('@/pages/permissions/PermissionModuleList', () => ({
  PermissionModuleList: ({ selectedRole }: { selectedRole: string }) => <div data-testid="modulo-role">{selectedRole}</div>,
}));

import PermissionsPage from '@/pages/PermissionsPage';

function montar() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <PermissionsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('FE-116 — cards de papel acessiveis por teclado', () => {
  it('cada card de papel recebe foco e responde a Enter e Espaco', () => {
    montar();
    const cardGerente = screen.getByRole('button', { name: 'Selecionar papel Gerente' });
    expect(cardGerente.tabIndex).toBe(0);
    expect(cardGerente.getAttribute('aria-pressed')).toBe('false');

    fireEvent.keyDown(cardGerente, { key: 'Enter' });
    expect(screen.getByTestId('modulo-role').textContent).toBe('manager');
    expect(cardGerente.getAttribute('aria-pressed')).toBe('true');

    const cardOperador = screen.getByRole('button', { name: 'Selecionar papel Operador' });
    fireEvent.keyDown(cardOperador, { key: ' ' });
    expect(screen.getByTestId('modulo-role').textContent).toBe('operator');
  });
});
