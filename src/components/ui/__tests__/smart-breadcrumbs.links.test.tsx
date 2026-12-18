import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { TooltipProvider } from '@/components/ui/tooltip';

vi.mock('@/hooks/usePermissions', () => ({
  usePermissions: () => ({ userRoles: [{ role: 'admin', is_active: true, expires_at: null }] }),
}));

// Item 614: telas de 1o nivel nao mostram mais a trilha; os atalhos rapidos sao
// testados em rotas com tela-pai, com a mesma config de acoes do app.
vi.mock('@/components/ui/breadcrumb-config', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../breadcrumb-config')>();
  return {
    ...actual,
    pageQuickActions: {
      'risk-rules': [
        { label: 'Aprovações Pendentes', path: '/approvals', icon: actual.pageQuickActions.drivers[0].icon },
        { label: 'Avaliações', path: '/evaluations', icon: actual.pageQuickActions.drivers[1].icon },
      ],
      'delivery-metrics': [
        { label: 'Mapa ao Vivo', path: '/map', icon: actual.pageQuickActions.orders[0].icon },
        { label: 'Métricas', path: '/delivery-metrics', icon: actual.pageQuickActions.orders[1].icon },
      ],
    },
  };
});

import SmartBreadcrumbs from '../smart-breadcrumbs';

/**
 * UX-094: navegacao de verdade e `<a href>`, nao botao com onClick — assim
 * Ctrl+clique e clique do meio abrem a tela em outra aba.
 */
function montar(rota: string) {
  return render(
    <MemoryRouter initialEntries={[rota]}>
      <TooltipProvider>
        <SmartBreadcrumbs />
      </TooltipProvider>
    </MemoryRouter>,
  );
}

describe('acoes rapidas da trilha de navegacao (UX-094)', () => {
  it('acao rapida e link com href', () => {
    montar('/risk-rules');
    const acao = screen.getByText('Aprovações Pendentes').closest('a');
    expect(acao, 'a trilha precisa aparecer para a acao rapida renderizar').not.toBeNull();
    expect(acao?.getAttribute('href')).toBe('/approvals');
  });

  it('toda acao rapida da rota vira link', () => {
    montar('/delivery-metrics');
    for (const [rotulo, destino] of [
      ['Mapa ao Vivo', '/map'],
      ['Métricas', '/delivery-metrics'],
    ]) {
      const alvos = screen.getAllByText(rotulo).map((el) => el.closest('a')).filter(Boolean);
      expect(alvos.some((a) => a?.getAttribute('href') === destino), rotulo).toBe(true);
    }
  });
});
