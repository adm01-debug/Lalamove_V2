import { useEffect } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom';

const montagens = vi.hoisted(() => ({ sidebar: 0, header: 0, conteudo: 0 }));

vi.mock('@/components/layout/Sidebar', () => ({
  Sidebar: () => {
    useEffect(() => {
      montagens.sidebar += 1;
    }, []);
    return <aside>menu</aside>;
  },
}));
vi.mock('@/components/layout/Header', () => ({
  Header: () => {
    useEffect(() => {
      montagens.header += 1;
    }, []);
    return <header>cabecalho</header>;
  },
}));
vi.mock('@/components/layout/MobileSidebar', () => ({ MobileSidebar: () => null }));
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
vi.mock('@/hooks/useRealtimeSubscriptions', () => ({ useOrdersRealtime: () => {} }));
vi.mock('@/hooks/useActiveAlerts', () => ({
  useActiveAlerts: () => ({ data: [] }),
  useAlertsRealtimeSubscription: () => {},
}));
vi.mock('@/hooks/usePendingApprovals', () => ({
  useApprovalStats: () => ({ data: { pending: 0 } }),
}));
vi.mock('@/hooks/use-mobile', () => ({ useIsMobile: () => false }));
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

import { AppLayout } from '@/components/layout/AppLayout';

function Tela({ nome }: { nome: string }) {
  const navigate = useNavigate();
  useEffect(() => {
    montagens.conteudo += 1;
  }, []);
  return (
    <div>
      <span>tela {nome}</span>
      {nome === 'pedidos' && (
        <button type="button" onClick={() => navigate('/drivers')}>ir-motoristas</button>
      )}
    </div>
  );
}

/**
 * Etapa 190: o conteudo da rota troca (e pode remontar), mas o menu lateral e
 * o cabecalho nao podem remontar a cada navegacao. Reintroduzir um
 * `key={pathname}` acima deles derruba este teste.
 */
describe('navegacao nao remonta (etapa 190)', () => {
  beforeEach(() => {
    montagens.sidebar = 0;
    montagens.header = 0;
    montagens.conteudo = 0;
  });

  it('Sidebar e Header ficam montados enquanto o conteudo da rota troca', () => {
    render(
      <MemoryRouter initialEntries={['/orders']}>
        <Routes>
          <Route element={<AppLayout />}>
            <Route path="/orders" element={<Tela nome="pedidos" />} />
            <Route path="/drivers" element={<Tela nome="motoristas" />} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );
    expect(montagens.sidebar).toBe(1);
    expect(montagens.header).toBe(1);
    expect(montagens.conteudo).toBe(1);

    fireEvent.click(screen.getByRole('button', { name: 'ir-motoristas' }));
    expect(screen.getByText('tela motoristas')).toBeTruthy();

    expect(montagens.sidebar).toBe(1);
    expect(montagens.header).toBe(1);
    expect(montagens.conteudo).toBe(2);
  });
});
