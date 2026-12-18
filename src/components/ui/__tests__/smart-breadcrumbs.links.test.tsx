import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { TooltipProvider } from '@/components/ui/tooltip';

vi.mock('@/hooks/usePermissions', () => ({
  usePermissions: () => ({ userRoles: [{ role: 'admin', is_active: true, expires_at: null }] }),
}));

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
    montar('/drivers');
    const acao = screen.getByText('Aprovações Pendentes').closest('a');
    expect(acao).not.toBeNull();
    expect(acao?.getAttribute('href')).toBe('/approvals');
  });

  it('toda acao rapida da rota vira link', () => {
    montar('/orders');
    for (const [rotulo, destino] of [
      ['Mapa ao Vivo', '/map'],
      ['Métricas', '/delivery-metrics'],
    ]) {
      const alvo = screen.getByText(rotulo).closest('a');
      expect(alvo?.getAttribute('href'), rotulo).toBe(destino);
    }
  });
});
