import { describe, it, expect, vi } from 'vitest';
import { act, renderHook, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import type { ReactNode } from 'react';

vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ user: { id: 'u1' }, signOut: vi.fn() }),
}));

vi.mock('@/hooks/usePermissions', () => ({
  usePermissions: () => ({
    userRoles: [{ role: 'admin', is_active: true, expires_at: null }],
    hasPermission: () => false,
    hasRole: () => false,
    canAccess: () => false,
  }),
}));

vi.mock('@/hooks/useTheme', () => ({ useTheme: () => ({ theme: 'light', toggleTheme: vi.fn() }) }));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: () => ({ select: () => ({ ilike: async () => ({ data: [], error: null }) }) }) },
}));

vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));

import { useCommandPaletteSearch } from '@/hooks/useCommandPaletteSearch';

function SondaLocalizacao() {
  return <span data-testid="busca">{useLocation().search}</span>;
}

function buscarNaTela(): string {
  return screen.getByTestId('busca').textContent ?? '';
}

const wrapper = ({ children }: { children: ReactNode }) => (
  <MemoryRouter initialEntries={['/']}>
    {children}
    <SondaLocalizacao />
  </MemoryRouter>
);

describe('useCommandPaletteSearch — termo da busca vai para a URL (UX-151)', () => {
  it('anexa ?q= preservando o highlight', () => {
    const { result } = renderHook(() => useCommandPaletteSearch(), { wrapper });
    act(() => result.current.handleSelectResult('/orders?highlight=abc', 'Maria Silva'));
    expect(buscarNaTela()).toContain('q=Maria+Silva');
    expect(buscarNaTela()).toContain('highlight=abc');
  });

  it('sem termo navega so com o caminho original', () => {
    const { result } = renderHook(() => useCommandPaletteSearch(), { wrapper });
    act(() => result.current.handleSelectResult('/orders?highlight=abc'));
    expect(buscarNaTela()).toBe('?highlight=abc');
  });
});
