import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { TooltipProvider } from '@/components/ui/tooltip';

vi.mock('@/hooks/usePermissions', () => ({
  usePermissions: () => ({ userRoles: [{ role: 'admin', is_active: true, expires_at: null }] }),
}));

import SmartBreadcrumbs from '../smart-breadcrumbs';
import { seloDeSecaoAgrega } from '../breadcrumb-config';

describe('selo de secao so quando agrega (item 616)', () => {
  it('nao mostra o selo quando o pai ja e da mesma secao', () => {
    expect(seloDeSecaoAgrega('Notificações', ['/alerts'])).toBe(false);
    render(
      <MemoryRouter initialEntries={['/alert-configurations']}>
        <TooltipProvider>
          <SmartBreadcrumbs />
        </TooltipProvider>
      </MemoryRouter>,
    );
    expect(document.querySelector('nav[aria-label="Navegação estrutural"]')).not.toBeNull();
    expect(screen.queryByText('Notificações')).toBeNull();
  });

  it('mostra o selo quando a tela esta numa secao diferente da tela-pai', () => {
    expect(seloDeSecaoAgrega('Sistema', ['/approvals'])).toBe(true);
    render(
      <MemoryRouter initialEntries={['/risk-rules']}>
        <TooltipProvider>
          <SmartBreadcrumbs />
        </TooltipProvider>
      </MemoryRouter>,
    );
    const nav = document.querySelector('nav[aria-label="Navegação estrutural"]');
    expect(nav?.textContent).toContain('Sistema');
  });

  it('sem secao nao mostra selo', () => {
    expect(seloDeSecaoAgrega(undefined, ['/orders'])).toBe(false);
  });
});
