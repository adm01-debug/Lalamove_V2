import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({
    user: { id: 'u1', email: 'gestor@promo.com.br', user_metadata: { full_name: 'Gestor Teste' } },
    signOut: vi.fn(),
  }),
}));
vi.mock('@/hooks/useTheme', () => ({ useTheme: () => ({ theme: 'light', toggleTheme: vi.fn() }) }));
vi.mock('@/hooks/usePermissions', () => ({
  usePermissions: () => ({ userRoles: [{ role: 'manager', is_active: true }] }),
}));
vi.mock('@/hooks/usePrefetch', () => ({ usePrefetch: () => ({ getPrefetchProps: () => ({}) }) }));
vi.mock('@/hooks/useSidebarCounts', () => ({
  useSidebarCounts: () => ({ unreadAlerts: 0, pendingApprovals: 0, openIncidents: 0, refetchCounts: vi.fn() }),
}));
vi.mock('@/hooks/useRealtimeSubscriptions', () => ({ useSidebarCountsRealtime: () => {}, useOrdersRealtime: () => {} }));

import { TooltipProvider } from '@/components/ui/tooltip';
import { Sidebar } from '@/components/layout/Sidebar';
import {
  CHAVE_CATEGORIAS_ABERTAS,
  CHAVE_MENU_PREFERENCIA_TABLET,
  CHAVE_MENU_RECOLHIDO,
} from '@/components/layout/preferencias-menu';

function renderSidebar() {
  return render(
    <MemoryRouter initialEntries={['/']}>
      <TooltipProvider>
        <Sidebar />
      </TooltipProvider>
    </MemoryRouter>,
  );
}

describe('Sidebar — estado do menu persistido (itens 621 e 622)', () => {
  beforeEach(() => localStorage.clear());

  it('reabre com o menu recolhido quando o usuario recolheu antes de recarregar', () => {
    localStorage.setItem(CHAVE_MENU_RECOLHIDO, '1');
    const { container } = renderSidebar();
    expect(container.querySelector('aside')?.className).toContain('w-20');
    expect(screen.getByRole('button', { name: 'Expandir menu lateral' })).toBeTruthy();
  });

  it('grava o recolhimento ao alternar o menu', () => {
    renderSidebar();
    fireEvent.click(screen.getByRole('button', { name: 'Recolher menu lateral' }));
    expect(localStorage.getItem(CHAVE_MENU_RECOLHIDO)).toBe('1');
  });

  it('no tablet (768–1023px) o menu nasce recolhido e expandir grava a escolha do tablet', () => {
    const larguraOriginal = Object.getOwnPropertyDescriptor(window, 'innerWidth');
    Object.defineProperty(window, 'innerWidth', { value: 820, configurable: true });
    try {
      const { container } = renderSidebar();
      expect(container.querySelector('aside')?.className).toContain('w-20');
      fireEvent.click(screen.getByRole('button', { name: 'Expandir menu lateral' }));
      expect(container.querySelector('aside')?.className).toContain('w-64');
      expect(localStorage.getItem(CHAVE_MENU_PREFERENCIA_TABLET)).toBe('0');
      // A escolha do tablet nao sobrescreve a preferencia do desktop.
      expect(localStorage.getItem(CHAVE_MENU_RECOLHIDO)).toBeNull();
    } finally {
      if (larguraOriginal) Object.defineProperty(window, 'innerWidth', larguraOriginal);
      else Object.defineProperty(window, 'innerWidth', { value: 1024, configurable: true });
    }
  });

  it('reabre com as categorias que estavam abertas e grava ao fechar', async () => {
    localStorage.setItem(CHAVE_CATEGORIAS_ABERTAS, JSON.stringify(['main', 'operations']));
    renderSidebar();
    expect(screen.getByRole('link', { name: 'Aprovações' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Operações/ }));
    await waitFor(() => {
      expect(JSON.parse(localStorage.getItem(CHAVE_CATEGORIAS_ABERTAS) || '[]')).toEqual(['main']);
    });
    expect(screen.queryByRole('link', { name: 'Aprovações' })).toBeNull();
  });
});
