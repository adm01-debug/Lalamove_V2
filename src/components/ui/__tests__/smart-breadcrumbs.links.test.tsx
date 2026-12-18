import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { TooltipProvider } from '@/components/ui/tooltip';
import { pageQuickActions } from '@/components/ui/breadcrumb-config';

vi.mock('@/hooks/usePermissions', () => ({
  usePermissions: () => ({ userRoles: [{ role: 'admin', is_active: true, expires_at: null }] }),
}));

// Item 614: telas de 1o nivel nao mostram mais a trilha; os atalhos rapidos sao
// testados em rotas com tela-pai. Item 617: as acoes agora sao derivadas das
// rotas irmas no route-config, sem record manual por segmento.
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
    const acao = screen.getByText('Motoristas').closest('a');
    expect(acao, 'a trilha precisa aparecer para a acao rapida renderizar').not.toBeNull();
    expect(acao?.getAttribute('href')).toBe('/drivers');
  });

  it('tela de metricas tem como atalho a tela irma de mapa', () => {
    montar('/delivery-metrics');
    const alvos = screen.getAllByText('Mapa ao Vivo').map((el) => el.closest('a')).filter(Boolean);
    expect(alvos.some((a) => a?.getAttribute('href') === '/live-map')).toBe(true);
  });
});

describe('acoes rapidas derivadas das rotas irmas (item 617)', () => {
  it.each([
    ['/drivers', [['Aprovações Pendentes', '/approvals'], ['Avaliações', '/evaluations']]],
    ['/orders', [['Mapa ao Vivo', '/live-map'], ['Métricas', '/delivery-metrics']]],
    ['/alerts', [['Configurar Alertas', '/alert-configurations'], ['Histórico', '/notification-history']]],
    ['/approvals', [['Motoristas', '/drivers'], ['Regras de Risco', '/risk-rules']]],
  ])('a tela %s mostra os atalhos esperados', (rota, esperado) => {
    expect(pageQuickActions(rota).map((a) => [a.label, a.path])).toEqual(esperado);
  });

  it('tela de menu sem irma de negocio nao ganha atalho', () => {
    expect(pageQuickActions('/incidents')).toEqual([]);
  });

  it('telas irmas de configuracao ganham atalho entre si', () => {
    const caminhos = pageQuickActions('/settings/maps').map((a) => a.path);
    expect(caminhos).toContain('/settings/lalamove');
  });
});
