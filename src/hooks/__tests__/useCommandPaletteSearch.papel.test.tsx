import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const state: { roles: string[] } = { roles: ["viewer"] };
const currentUser: { id: string } | null = { id: 'u1' };

vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ user: currentUser, signOut: vi.fn() }),
}));

vi.mock('@/hooks/usePermissions', () => ({
  usePermissions: () => ({
    userRoles: state.roles.map((role) => ({ role, is_active: true, expires_at: null })),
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

const wrapper = ({ children }: { children: unknown }) => <MemoryRouter>{children as never}</MemoryRouter>;

describe('useCommandPaletteSearch — recorte por papel (etapa 256)', () => {
  it('viewer não recebe atalhos de admin na paleta', () => {
    state.roles = ['viewer'];
    const { result } = renderHook(() => useCommandPaletteSearch(), { wrapper });
    const paths = result.current.navigationItems.map((item) => item.path);
    expect(paths).not.toContain('/roles');
    expect(paths).not.toContain('/permissions');
    expect(paths).not.toContain('/ip-whitelist');
    expect(paths).not.toContain('/webhooks');
    expect(paths).not.toContain('/approvals');
    expect(paths).toContain('/');
  });

  it('admin continua recebendo tudo', () => {
    state.roles = ['admin'];
    const { result } = renderHook(() => useCommandPaletteSearch(), { wrapper });
    const paths = result.current.navigationItems.map((item) => item.path);
    expect(paths).toContain('/roles');
    expect(paths).toContain('/permissions');
    expect(paths).toContain('/webhooks');
  });
});