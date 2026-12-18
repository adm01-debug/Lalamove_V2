import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

vi.mock('@/hooks/useActiveAlerts', () => ({
  useActiveAlerts: () => ({ data: [], isLoading: false }),
  useAlertActions: () => ({
    dismissMutation: { mutate: vi.fn() },
    markAsReadMutation: { mutate: vi.fn() },
  }),
}));
vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({
    user: { id: 'u1', email: 'dev@promo.com', user_metadata: { full_name: 'Dev Promo' } },
    signOut: vi.fn(async () => {}),
  }),
}));
vi.mock('@/hooks/useTheme', () => ({
  useTheme: () => ({ mode: 'light', setMode: vi.fn(), isDark: false }),
}));
vi.mock('@/components/ui/smart-breadcrumbs', () => ({
  SmartBreadcrumbs: () => <div data-testid="breadcrumb-desktop" />,
  MobileBreadcrumbs: () => <div data-testid="breadcrumb-mobile" />,
}));
vi.mock('@/components/ui/language-selector', () => ({ LanguageSelector: () => null }));
vi.mock('@/components/ui/back-button', () => ({ BackButton: () => null }));

import { Header } from '@/components/layout/Header';

function montar(rota: string) {
  return render(
    <MemoryRouter initialEntries={[rota]}>
      <Header title="Tela" subtitle="Subtitulo" />
    </MemoryRouter>,
  );
}

describe('item 627 — Header reserva a altura do breadcrumb', () => {
  beforeEach(() => cleanup());

  it('mantem os dois slots de breadcrumb com min-h de 32px', () => {
    const { container } = montar('/orders');
    const slots = Array.from(container.querySelectorAll('header > div')).filter((div) =>
      div.className.includes('min-h-[32px]'),
    );
    expect(slots.length).toBe(2);
  });

  it('nao desmonta o breadcrumb mobile na home', () => {
    montar('/');
    const slots = Array.from(document.querySelectorAll('header > div')).filter((div) =>
      div.className.includes('min-h-[32px]'),
    );
    expect(slots.length).toBe(2);
  });
});
