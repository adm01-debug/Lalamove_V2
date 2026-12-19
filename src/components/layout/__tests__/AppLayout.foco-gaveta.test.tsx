import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/components/layout/Sidebar', () => ({
  Sidebar: () => <aside>menu desktop</aside>,
}));
vi.mock('@/components/layout/MobileBottomNav', () => ({ MobileBottomNav: () => null }));
vi.mock('@/components/ui/floating-action-button', () => ({
  FloatingActionButton: () => null,
  useFloatingActionButton: () => ({}),
}));
vi.mock('@/components/ui/keyboard-shortcuts-modal', () => ({ KeyboardShortcutsModal: () => null }));
vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ user: { id: 'u1', email: 'gestor@promo.com.br' }, loading: false }),
}));
vi.mock('@/hooks/usePermissions', () => ({
  usePermissions: () => ({ userRoles: [{ role: 'admin', is_active: true }] }),
}));
vi.mock('@/hooks/useSidebarCounts', () => ({
  useSidebarCounts: () => ({ unreadAlerts: 0, pendingApprovals: 0, openIncidents: 0, refetchCounts: vi.fn() }),
}));
vi.mock('@/hooks/useRealtimeSubscriptions', () => ({ useSidebarCountsRealtime: () => {}, useOrdersRealtime: () => {} }));
vi.mock('@/hooks/useActiveAlerts', () => ({
  useActiveAlerts: () => ({ data: [] }),
  useAlertsRealtimeSubscription: () => {},
  useAlertActions: () => ({
    dismissMutation: { mutate: vi.fn() },
    restoreMutation: { mutate: vi.fn() },
    markAsReadMutation: { mutate: vi.fn() },
    markAsUnreadMutation: { mutate: vi.fn() },
  }),
}));
vi.mock('@/hooks/usePendingApprovals', () => ({
  useApprovalStats: () => ({ data: { pending: 0 } }),
}));
vi.mock('@/hooks/use-mobile', () => ({ useIsMobile: () => false, useIsTablet: () => false }));
vi.mock('@/hooks/useContextualHints', () => ({ useContextualHints: () => [] }));
vi.mock('@/hooks/useSincroniaEntreAbas', () => ({ useSincroniaEntreAbas: () => {} }));
vi.mock('@/hooks/useVoltarComAtalho', () => ({
  useVoltarComAtalho: () => () => {},
  ehAtalhoDeVoltar: () => false,
  temVoltar: () => false,
}));
vi.mock('@/components/layout/voltar-bloqueado', () => ({
  VoltarBloqueadoProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
vi.mock('@/components/layout/saida-protegida', () => ({
  SaidaProtegidaProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
vi.mock('@/components/layout/saida-protegida-contexto', () => ({
  useSaidaProtegida: () => ({ sairPara: () => {} }),
}));
vi.mock('@/utils/alertSounds', () => ({ enableAudioOnInteraction: () => {} }));
vi.mock('@/hooks/useTheme', () => ({
  useTheme: () => ({ mode: 'light', setMode: vi.fn(), isDark: false }),
}));

import { AppLayout } from '@/components/layout/AppLayout';

beforeEach(() => {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }));
});

describe('UX-106 - foco volta ao botao do menu ao fechar a gaveta mobile', () => {
  it('abre pelo botao, fecha com Esc e devolve o foco ao botao', async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={['/orders']}>
          <Routes>
            <Route path="/orders" element={<AppLayout />}>
              <Route index element={<main>conteudo</main>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    const botaoMenu = screen.getByLabelText('Abrir menu');
    botaoMenu.focus();
    expect(document.activeElement).toBe(botaoMenu);

    fireEvent.click(botaoMenu);
    const nav = await screen.findByRole('navigation', { name: 'Navegação principal (mobile)' });
    expect(nav).toBeTruthy();
    expect(document.activeElement).not.toBe(botaoMenu);

    fireEvent.keyDown(document.activeElement as HTMLElement, { key: 'Escape' });

    await waitFor(() => {
      expect(screen.queryByRole('navigation', { name: 'Navegação principal (mobile)' })).toBeNull();
      expect(document.activeElement).toBe(botaoMenu);
    });
  });
});
