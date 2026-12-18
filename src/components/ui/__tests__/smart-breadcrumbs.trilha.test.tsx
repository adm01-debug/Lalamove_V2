import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { TooltipProvider } from '@/components/ui/tooltip';

vi.mock('@/hooks/usePermissions', () => ({
  usePermissions: () => ({ userRoles: [{ role: 'admin', is_active: true, expires_at: null }] }),
}));

import SmartBreadcrumbs from '../smart-breadcrumbs';
import { breadcrumbDoPath } from '@/routes/route-config';

function montar(rota: string) {
  return render(
    <MemoryRouter initialEntries={[rota]}>
      <TooltipProvider>
        <SmartBreadcrumbs />
      </TooltipProvider>
    </MemoryRouter>,
  );
}

describe('trilha de navegação completa (UX-191)', () => {
  it('mostra Home, os ancestrais e a página atual como itens da mesma trilha', () => {
    const rota = '/alert-configurations';
    montar(rota);
    const nav = screen.getByRole('navigation', { name: 'Navegação estrutural' });
    const itens = Array.from(nav.querySelectorAll('ol > li'));
    const esperados = ['Home', ...breadcrumbDoPath(rota).map((r) => r.label)];
    expect(itens.map((li) => li.textContent?.trim())).toEqual(esperados);
    const ultimo = itens[itens.length - 1];
    expect(ultimo.getAttribute('aria-current')).toBe('page');
    for (const item of itens.slice(0, -1)) {
      expect(item.getAttribute('aria-current')).toBeNull();
    }
  });

  it('ancestral vira link clicável para a rota pai e a página atual não é link', () => {
    const rota = '/alert-configurations';
    const trilha = breadcrumbDoPath(rota);
    expect(trilha.length).toBeGreaterThan(1);
    const { container } = montar(rota);
    const pai = trilha[trilha.length - 2];
    const linkPai = container.querySelector(`ol > li a[href="${pai.path}"]`);
    expect(linkPai).not.toBeNull();
    expect(linkPai?.textContent?.trim()).toBe(pai.label);
    const atual = container.querySelector('ol > li[aria-current="page"]');
    expect(atual?.querySelector('a')).toBeNull();
  });
});
