import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { TooltipProvider } from '@/components/ui/tooltip';

vi.mock('@/hooks/usePermissions', () => ({
  usePermissions: () => ({ userRoles: [{ role: 'admin', is_active: true, expires_at: null }] }),
}));

const trilhaLonga = vi.hoisted(() => [
  { path: '/nivel-1', label: 'Nível 1', description: '' },
  { path: '/nivel-2', label: 'Nível 2', description: '' },
  { path: '/nivel-3', label: 'Nível 3', description: '' },
  { path: '/nivel-4', label: 'Nível 4', description: '' },
  { path: '/nivel-5', label: 'Nível 5', description: '' },
]);

vi.mock('@/hooks/useRouteMeta', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/hooks/useRouteMeta')>();
  return { ...actual, trilhaDoPath: () => trilhaLonga };
});

import SmartBreadcrumbs from '../smart-breadcrumbs';

describe('item 615 (UX-044): trilha longa colapsa os itens do meio', () => {
  it('deixa Home e a tela atual visiveis e recolhe os intermediarios num menu', () => {
    render(
      <MemoryRouter initialEntries={['/alert-configurations']}>
        <TooltipProvider>
          <SmartBreadcrumbs showFavorites={false} showQuickActions={false} />
        </TooltipProvider>
      </MemoryRouter>,
    );
    const itens = Array.from(
      document.querySelectorAll('nav[aria-label="Navegação estrutural"] ol > li'),
    );
    expect(itens).toHaveLength(3);
    expect(itens[0].textContent).toContain('Home');
    expect(itens[2].getAttribute('aria-current')).toBe('page');
    expect(itens[2].textContent).toContain('Nível 5');

    const gatilho = screen.getByRole('button', { name: 'Mostrar 4 itens ocultos da trilha' });
    fireEvent.pointerDown(gatilho, { button: 0, ctrlKey: false });
    fireEvent.click(gatilho);

    for (const nivel of ['Nível 1', 'Nível 2', 'Nível 3', 'Nível 4']) {
      const links = screen.getAllByText(nivel).map((el) => el.closest('a')).filter(Boolean);
      expect(links.length, nivel).toBeGreaterThan(0);
    }
  });
});
