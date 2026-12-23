import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ExperimentosContext } from '@/hooks/experimentoContexto';
import {
  atribuirExperimento,
  EXPERIMENTO_FAB_MOBILE,
  VARIANTES_FAB_MOBILE,
} from '@/lib/experiment';

const roles: string[] = ['manager'];
const trackNavigation = vi.fn();

vi.mock('@/hooks/usePermissions', () => ({
  usePermissions: () => ({
    userRoles: roles.map((role) => ({ role, is_active: true, expires_at: null })),
  }),
}));
vi.mock('@/hooks/useActiveAlerts', () => ({ useActiveAlerts: () => ({ data: [] }) }));
vi.mock('@/hooks/usePendingApprovals', () => ({
  useApprovalStats: () => ({ data: { pending: 0 } }),
}));
vi.mock('@/hooks/usePrefetch', () => ({
  usePrefetch: () => ({ getPrefetchProps: () => ({}) }),
}));
vi.mock('@/services/navigationTelemetry', async (importOriginal) => {
  const real = await importOriginal<typeof import('@/services/navigationTelemetry')>();
  return {
    ...real,
    trackNavigation: (...args: unknown[]) => trackNavigation(...args),
  };
});

import { MobileBottomNav } from '@/components/layout/MobileBottomNav';

function usuarioComBraco(indice: number): string {
  for (let i = 0; i < 500; i += 1) {
    const id = `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`;
    const atr = atribuirExperimento(EXPERIMENTO_FAB_MOBILE, VARIANTES_FAB_MOBILE, id);
    if (atr?.indice === indice) return id;
  }
  throw new Error(`nenhum usuario no braco ${indice}`);
}

function renderEm(rota: string, userId: string) {
  return render(
    <MemoryRouter initialEntries={[rota]}>
      <ExperimentosContext.Provider value={{ userId, atribuicoes: [], registrar: () => {} }}>
        <MobileBottomNav />
      </ExperimentosContext.Provider>
    </MemoryRouter>,
  );
}

describe('MobileBottomNav — experimento do FAB (etapa 180 / UX-180)', () => {
  beforeEach(() => trackNavigation.mockReset());

  it('braco sem esconde o FAB mesmo em rota com acao primaria', () => {
    renderEm('/orders', usuarioComBraco(1));
    expect(screen.queryByRole('button', { name: 'Novo pedido' })).toBeNull();
  });

  it('braco com mantem o FAB e o clique registra fab_click com o braco', () => {
    renderEm('/orders', usuarioComBraco(0));
    const fab = screen.getByRole('button', { name: 'Novo pedido' });
    const ouvinte = vi.fn();
    document.addEventListener('lalamove:novo-pedido', ouvinte);
    fireEvent.click(fab);
    document.removeEventListener('lalamove:novo-pedido', ouvinte);
    expect(ouvinte).toHaveBeenCalledTimes(1);
    expect(trackNavigation).toHaveBeenCalledWith(
      expect.objectContaining({
        event: 'fab_click',
        from_path: '/orders',
        via: 'fab|fab-mobile=com',
        variante: 'fab-mobile: com',
      }),
    );
  });
});
