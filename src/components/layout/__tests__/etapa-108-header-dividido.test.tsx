import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { TooltipProvider } from '@/components/ui/tooltip';

const ler = (rel: string) => readFileSync(resolve(process.cwd(), rel), 'utf8');

vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({
    user: { email: 'ana@promo.com.br', user_metadata: { full_name: 'Ana Souza' } },
    signOut: vi.fn(),
  }),
}));
vi.mock('@/hooks/useTheme', () => ({
  useTheme: () => ({ mode: 'dark', setMode: vi.fn(), isDark: true }),
  ThemeMode: {},
}));
vi.mock('@/hooks/useActiveAlerts', () => ({
  useActiveAlerts: () => ({
    data: [
      { id: 'a1', severity: 'CRITICAL', title: 'Pedido travado', message: 'm', isRead: false, createdAt: new Date() },
      { id: 'a2', severity: 'WARNING', title: 'Motorista offline', message: 'm', isRead: false, createdAt: new Date() },
      { id: 'a3', severity: 'INFO', title: 'Sync ok', message: 'm', isRead: false, createdAt: new Date() },
    ],
    isLoading: false,
  }),
  useAlertActions: () => ({
    dismissMutation: { mutate: vi.fn() },
    markAsReadMutation: { mutate: vi.fn() },
  }),
}));
vi.mock('@/components/ui/smart-breadcrumbs', () => ({
  SmartBreadcrumbs: () => <div data-testid="breadcrumbs" />,
  MobileBreadcrumbs: () => <div data-testid="breadcrumbs-mobile" />,
}));
vi.mock('@/components/ui/language-selector', () => ({
  LanguageSelector: () => <div data-testid="lang" />,
}));

import { Header } from '@/components/layout/Header';

describe('Header dividido (etapa 108)', () => {
  it('o Header nao consome mais alerts nem sessao - so compoe os irmaos', () => {
    const src = ler('src/components/layout/Header.tsx');
    expect(src).not.toContain('useActiveAlerts');
    expect(src).not.toContain('useAlertActions');
    expect(src).not.toContain('useAuth');
    expect(src).toContain('<HeaderSearch />');
    expect(src).toContain('<HeaderNotifications />');
    expect(src).toContain('<HeaderUser />');
  });

  it('cada pedaco consome o hook que provoca o re-render', () => {
    expect(ler('src/components/layout/HeaderNotifications.tsx')).toContain('useActiveAlerts()');
    expect(ler('src/components/layout/HeaderUser.tsx')).toContain('useAuth()');
    expect(ler('src/components/layout/HeaderSearch.tsx')).toContain('openCommandPalette');
    // O Header enxuto nao pode voltar a crescer para 400+ linhas.
    expect(ler('src/components/layout/Header.tsx').split('\n').length).toBeLessThan(200);
  });

  it('a barra continua mostrando titulo, sino com a contagem e o usuario', () => {
    render(
      <MemoryRouter initialEntries={['/pedidos']}>
        <TooltipProvider>
          <Header title="Pedidos" subtitle="Todos" />
        </TooltipProvider>
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { name: 'Pedidos' })).toBeTruthy();
    expect(screen.getByLabelText('Notificações (3 não lidas)')).toBeTruthy();
    expect(screen.getByText('Ana Souza')).toBeTruthy();
  });
});
