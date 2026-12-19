import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, act, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const store = vi.hoisted(() => ({
  alerts: [] as Array<{
    id: string;
    severity: string;
    title: string;
    message: string;
    isRead: boolean;
    createdAt: Date;
  }>,
  listeners: new Set<() => void>(),
  authRenders: 0,
}));

vi.mock('@/hooks/useActiveAlerts', async () => {
  const React = await import('react');
  return {
    useActiveAlerts: () => {
      const [, force] = React.useState(0);
      React.useEffect(() => {
        const bump = () => force((n) => n + 1);
        store.listeners.add(bump);
        return () => {
          store.listeners.delete(bump);
        };
      }, []);
      return { data: store.alerts, isLoading: false };
    },
    useAlertActions: () => ({
      dismissMutation: { mutate: vi.fn() },
      markAsReadMutation: { mutate: vi.fn() },
    }),
  };
});

vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => {
    store.authRenders += 1;
    return {
      user: { id: 'u1', email: 'dev@promo.com', user_metadata: { full_name: 'Dev Promo' } },
      signOut: vi.fn(async () => {}),
    };
  },
}));

vi.mock('@/hooks/useTheme', () => ({
  useTheme: () => ({ mode: 'light', setMode: vi.fn(), isDark: false }),
}));

vi.mock('@/components/ui/smart-breadcrumbs', () => ({
  SmartBreadcrumbs: () => null,
  MobileBreadcrumbs: () => null,
}));
vi.mock('@/components/ui/language-selector', () => ({ LanguageSelector: () => null }));
vi.mock('@/components/ui/back-button', () => ({ BackButton: () => null }));

import { Header } from '@/components/layout/Header';
import { getSeverityConfig, getShortcutSymbol } from '@/components/layout/header/header-utils';

const renderHeader = () =>
  render(
    <MemoryRouter initialEntries={['/dashboard']}>
      <Header title="Dashboard" subtitle="Visão geral" />
    </MemoryRouter>,
  );

describe('Header — etapa 108 (quebra em HeaderSearch / HeaderNotifications / HeaderUser)', () => {
  beforeEach(() => {
    cleanup();
    store.alerts = [];
    store.listeners.clear();
    store.authRenders = 0;
  });

  it('mantem a busca global acessivel e despacha o atalho Ctrl/Cmd+K', () => {
    const listener = vi.fn();
    window.addEventListener('keydown', listener);
    renderHeader();

    const busca = screen.getByLabelText(/Buscar em tudo - abrir busca e navegação rápida/);
    fireEvent.click(busca);

    const evento = listener.mock.calls[0]?.[0] as KeyboardEvent;
    expect(evento.key).toBe('k');
    // Ctrl em plataformas nao-Mac, Meta no macOS — um dos dois precisa vir marcado.
    expect(evento.ctrlKey || evento.metaKey).toBe(true);
    window.removeEventListener('keydown', listener);
  });

  it('atualizar os alertas re-renderiza o sino sem tocar no bloco do usuario', () => {
    renderHeader();
    const rendersAntes = store.authRenders;
    expect(rendersAntes).toBe(1);

    expect(screen.getByLabelText('Notificações')).toBeTruthy();

    act(() => {
      store.alerts = [
        {
          id: 'a1',
          severity: 'CRITICAL',
          title: 'Falha na entrega',
          message: 'Pedido 123 atrasado',
          isRead: false,
          createdAt: new Date(),
        },
      ];
      store.listeners.forEach((bump) => bump());
    });

    // O sino reagiu (contador de nao lidas subiu)...
    expect(screen.getByLabelText('Notificações (1 não lidas)')).toBeTruthy();
    // ...e o menu do usuario nao foi remontado.
    expect(store.authRenders).toBe(rendersAntes);
  });

  it('helpers do cabecalho seguem puros', () => {
    expect(getShortcutSymbol('MacIntel')).toBe('\u2318');
    expect(getShortcutSymbol('Win32')).toBe('Ctrl+');
    expect(getSeverityConfig('CRITICAL').color).toBe('text-destructive');
    expect(getSeverityConfig('WARNING').color).toBe('text-warning');
    expect(getSeverityConfig('INFO').color).toBe('text-info');
  });

  // Item 494: `truncate` no titulo (e no subtitulo) deixava a linha do bloco
  // com largura minima automatica; na linha do cabecalho, a esquerda crescia
  // ate encostar nas acoes e o titulo colapsava para 0 px de largura (quebra
  // palavra a palavra, 717 px de altura no desktop a 1280 px). O bloco
  // precisa de `min-w-0` explicito para encolher e quebrar linha com largura
  // util, como ja acontecia no tablet e no celular.
  it('bloco do titulo encolhe (min-w-0) e nunca colapsa para largura zero', () => {
    renderHeader();
    const titulo = screen.getByRole('heading', { level: 1, name: 'Dashboard' });
    const bloco = titulo.parentElement as HTMLElement;
    expect(bloco.className).toContain('min-w-0');
    expect(titulo.className).toContain('break-words');
  });
});
