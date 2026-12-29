/**
 * WCAG 2.1.4 — Character Key Shortcuts.
 *
 * `a` aprova e `x` reprova motorista com UMA tecla, sem modificador e sem
 * confirmacao (`ApprovalsPage.tsx:278` chama `handleApprove` direto, que chama
 * `approveMutation.mutate`). Enquanto o listener vivia em `window`, qualquer
 * tecla solta na pagina disparava a decisao — e no modo de navegacao do leitor
 * de tela `a`, `x` e `k` sao teclas de navegacao rapida do NVDA/JAWS, entao
 * quem usa leitor de tela aprovava motorista so de percorrer a fila.
 *
 * O criterio aceita tres remedios: desligar, remapear, ou valer so com foco.
 * Estes testes travam o terceiro.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const usePendingApprovalsMock = vi.fn();
const aprovar = vi.fn();
const reprovar = vi.fn();

vi.mock('@/hooks/usePendingApprovals', async () => {
  const real = await vi.importActual<Record<string, unknown>>('@/hooks/usePendingApprovals');
  return {
    ...real,
    usePendingApprovals: (...a: unknown[]) => usePendingApprovalsMock(...a),
    useApprovalActions: () => ({
      approveMutation: { mutate: aprovar, isPending: false },
      rejectMutation: { mutate: reprovar, isPending: false },
      whitelistMutation: { mutate: vi.fn(), isPending: false },
      blacklistMutation: { mutate: vi.fn(), isPending: false },
    }),
  };
});

vi.mock('@/hooks/useAchievementsSystem', () => ({
  useApprovalAchievements: () => ({ data: [] }),
  AchievementPoints: () => <span>0 pts</span>,
}));
vi.mock('@/hooks/useApprovalRealtime', () => ({ useApprovalRealtime: () => undefined }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: vi.fn(), channel: vi.fn(), removeChannel: vi.fn() },
}));
vi.mock('sonner', () => ({
  toast: Object.assign(vi.fn(), { info: vi.fn(), success: vi.fn(), error: vi.fn() }),
}));

import { ApprovalsPage } from '../ApprovalsPage';

// jsdom nao implementa scrollIntoView, e a pagina rola o item em foco.
if (!Element.prototype.scrollIntoView) {
  Element.prototype.scrollIntoView = vi.fn();
}

const APROVACAO = {
  id: 'apr-1',
  driverId: 'drv-1',
  orderId: 'ord-1',
  status: 'PENDING' as const,
  riskScore: 10,
  riskFactors: [],
  requestedAt: new Date('2026-12-01T10:00:00Z'),
};

function renderizar() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/approvals?item=apr-1']}>
        <ApprovalsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function fila() {
  const el = document.querySelector('[aria-label^="Fila de aprovações pendentes"]');
  if (!el) throw new Error('container da fila sumiu — o listener nao tem onde morar');
  return el;
}

describe('ApprovalsPage — atalho destrutivo so com foco na fila (WCAG 2.1.4)', () => {
  beforeEach(() => {
    usePendingApprovalsMock.mockReset();
    aprovar.mockReset();
    reprovar.mockReset();
    usePendingApprovalsMock.mockReturnValue({
      data: { approvals: [APROVACAO], totalCount: 1 },
      isLoading: false,
      error: null,
      refetch: vi.fn(),
      isFetching: false,
    });
  });

  it('tecla `a` fora da fila NAO aprova', () => {
    renderizar();
    fireEvent.keyDown(document.body, { key: 'a' });
    expect(aprovar).not.toHaveBeenCalled();
  });

  it('tecla `x` fora da fila NAO reprova', () => {
    renderizar();
    fireEvent.keyDown(document.body, { key: 'x' });
    expect(reprovar).not.toHaveBeenCalled();
  });

  it('tecla `a` com foco na fila aprova o item em foco', () => {
    renderizar();
    fireEvent.keyDown(fila(), { key: 'a' });
    expect(aprovar).toHaveBeenCalledTimes(1);
    expect(aprovar.mock.calls[0][0]).toMatchObject({ approvalId: 'apr-1', driverId: 'drv-1' });
  });

  it('a fila anuncia as teclas no proprio rotulo (quem usa leitor de tela descobre)', () => {
    renderizar();
    const rotulo = fila().getAttribute('aria-label') ?? '';
    for (const trecho of ['A aprova', 'X reprova', 'J e K']) {
      expect(rotulo).toContain(trecho);
    }
  });

  it('a fila aceita foco programatico, senao a tecla nunca chega', () => {
    renderizar();
    expect(fila().getAttribute('tabindex')).toBe('-1');
  });
});
