import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { FunctionsHttpError } from '@supabase/supabase-js';

const estado = vi.hoisted(() => ({
  papel: 'viewer' as 'viewer' | 'operator' | 'manager',
  frota: { items: [] as Array<{ driver_fid: string }>, paginaCheia: false, copia: false },
  paginas: [] as number[],
}));

const sino = vi.hoisted(() => ({ dispensar: vi.fn(), sucesso: vi.fn() }));
vi.mock('sonner', () => ({ toast: { success: sino.sucesso, error: vi.fn() } }));
vi.mock('@/hooks/useActiveAlerts', () => ({
  useActiveAlerts: () => ({
    data: [{ id: 'x1', severity: 'INFO', title: 'Alerta', message: 'Teste', isRead: false, createdAt: new Date() }],
    isLoading: false,
  }),
  useAlertActions: () => ({
    dismissMutation: { mutate: sino.dispensar },
    restoreMutation: { mutate: vi.fn() },
    markAsReadMutation: { mutate: vi.fn() },
    markAsUnreadMutation: { mutate: vi.fn() },
  }),
}));

vi.mock('@/hooks/usePermissions', () => ({
  usePermissions: () => ({
    hasRole: (papel: string) => papel === estado.papel,
    isManagerOrAbove: () => estado.papel === 'manager',
  }),
}));

vi.mock('@/hooks/useLalamoveUapi', () => ({
  FLEET_PAGE_SIZE: 50,
  UapiError: class extends Error {},
  useUapiFleet: (_kind: string, _busca?: string, pagina = 1) => {
    estado.paginas.push(pagina);
    return {
      data: {
        items: estado.frota.items,
        paginaCheia: estado.frota.paginaCheia,
        freshness: { servedFromSnapshot: estado.frota.copia },
      },
      isLoading: false,
      isError: false,
      isFetching: false,
      refetch: vi.fn(),
    };
  },
  useFleetMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useFleetSearch: () => ({ term: '', setTerm: vi.fn(), value: '', setValue: vi.fn() }),
}));
vi.mock('@/components/lalamove/UapiSnapshotBadge', () => ({ UapiSnapshotBadge: () => null }));
vi.mock('@/components/lalamove/UapiWriteQueueNotice', () => ({ UapiWriteQueueNotice: () => null }));

import UnauthorizedPage from '@/pages/UnauthorizedPage';
import { UapiFleetPanel } from '@/components/lalamove/UapiFleetPanel';
import { ApprovalQueue } from '@/components/dashboard/ApprovalQueue';
import { AlertsPanel } from '@/components/dashboard/AlertsPanel';
import { HeaderNotifications } from '@/components/layout/HeaderNotifications';
import { alcancaDestino, atalhoDoDestino, destinoDoAtalho } from '@/lib/shortcuts';
import { mensagemDeErro } from '@/lib/edge-error';
import { parseOrderError } from '@/lib/orderErrors';
import type { Alert, DriverApproval } from '@/types';

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});
beforeEach(() => {
  estado.papel = 'viewer';
  estado.frota = { items: [{ driver_fid: 'f1' }], paginaCheia: false, copia: false };
  estado.paginas.length = 0;
});

const telaSemAcesso = () =>
  render(
    <MemoryRouter>
      <UnauthorizedPage />
    </MemoryRouter>,
  );

describe('E010: solicitar acesso', () => {
  it('sem destino configurado o botao nao aparece', () => {
    vi.stubEnv('VITE_ACCESS_REQUEST_EMAIL', '');
    telaSemAcesso();
    expect(screen.queryByText('Solicitar acesso')).toBeNull();
  });

  it('com destino configurado o link usa o endereco', () => {
    vi.stubEnv('VITE_ACCESS_REQUEST_EMAIL', 'acesso@exemplo.test');
    telaSemAcesso();
    const href = screen.getByText('Solicitar acesso').closest('a')?.getAttribute('href');
    expect(href).toMatch(/^mailto:acesso@exemplo\.test\?subject=Solicita/);
  });
});

describe('E012: atalhos e painel seguem o papel', () => {
  it.each(['o', 'm', 'a', 'l', 'i', 's'])('G %s nao leva o viewer a tela proibida', (letra) => {
    expect(destinoDoAtalho(letra, 'viewer')).toBeNull();
  });

  it('o viewer continua indo ao painel e ao mapa; o botao flutuante usa a mesma regra', () => {
    expect(destinoDoAtalho('d', 'viewer')).toBe('/');
    expect(destinoDoAtalho('p', 'viewer')).toBe('/map');
    expect(alcancaDestino('/orders', 'viewer')).toBe(false);
    expect(alcancaDestino('/orders', 'operator')).toBe(true);
  });

  it('a busca anuncia o atalho que o teclado executa', () => {
    expect(atalhoDoDestino('/map')).toBe('G P');
    expect(atalhoDoDestino('/alerts')).toBe('G L');
    expect(atalhoDoDestino('/security')).toBeUndefined();
  });

  const pendencia = {
    id: 'a1',
    driverId: 'd1',
    driverName: 'Motorista Teste',
    riskScore: 50,
    riskFactors: [],
    requestedAt: new Date(),
    status: 'PENDING',
    reason: 'teste',
  } as unknown as DriverApproval;

  it('fila sem permissao de decidir nao desenha Aprovar nem Rejeitar', () => {
    render(<ApprovalQueue approvals={[pendencia]} />, { wrapper: MemoryRouter });
    expect(screen.queryByRole('button', { name: /aprovar|rejeitar/i })).toBeNull();
  });

  it('com permissao o clique chega a acao', () => {
    const aprovar = vi.fn();
    render(<ApprovalQueue approvals={[pendencia]} onApprove={aprovar} onReject={vi.fn()} />, {
      wrapper: MemoryRouter,
    });
    fireEvent.click(screen.getByRole('button', { name: /aprovar/i }));
    expect(aprovar).toHaveBeenCalledWith(pendencia);
  });

  it('alerta so tem Dispensar quando ha quem dispense', () => {
    const alerta = {
      id: 'x1',
      type: 'LATE_DELIVERY',
      severity: 'INFO',
      title: 'Alerta',
      message: 'Teste',
      isRead: false,
      createdAt: new Date(),
    } as unknown as Alert;
    const { rerender } = render(<AlertsPanel alerts={[alerta]} />, { wrapper: MemoryRouter });
    expect(screen.queryByRole('button', { name: 'Dispensar alerta' })).toBeNull();
    rerender(<AlertsPanel alerts={[alerta]} onDismiss={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Dispensar alerta' })).toBeTruthy();
  });
});

describe('E012 e E008: sino', () => {
  const abrir = () => {
    render(<HeaderNotifications />, { wrapper: MemoryRouter });
    fireEvent.click(screen.getAllByRole('button')[0]);
  };

  it('quem so consulta nao ve Dispensar', () => {
    abrir();
    expect(screen.getByText('Teste')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Dispensar alerta' })).toBeNull();
  });

  it('o aviso de sucesso so aparece depois que a gravacao volta', () => {
    estado.papel = 'operator';
    abrir();
    fireEvent.click(screen.getByRole('button', { name: 'Dispensar alerta' }));
    expect(sino.sucesso).not.toHaveBeenCalled();
    sino.dispensar.mock.calls[0][1].onSuccess();
    expect(sino.sucesso).toHaveBeenCalledTimes(1);
  });
});

describe('E013: frota alem dos 50', () => {
  it('ao vivo com pagina cheia, Proxima pede a pagina 2', () => {
    estado.frota.paginaCheia = true;
    render(<UapiFleetPanel />);
    fireEvent.click(screen.getByRole('button', { name: 'Próxima' }));
    expect(estado.paginas.at(-1)).toBe(2);
  });

  it('pagina 2 vazia ainda deixa voltar', () => {
    estado.frota.paginaCheia = true;
    const { rerender } = render(<UapiFleetPanel />);
    estado.frota.items = [];
    fireEvent.click(screen.getByRole('button', { name: 'Próxima' }));
    rerender(<UapiFleetPanel />);
    fireEvent.click(screen.getByRole('button', { name: 'Anterior' }));
    expect(estado.paginas.at(-1)).toBe(1);
  });

  it('na copia guardada avisa o limite e nao oferece pagina que nao existe', () => {
    estado.frota.paginaCheia = true;
    estado.frota.copia = true;
    render(<UapiFleetPanel />);
    expect(screen.getByText(/só os 50 primeiros motoristas foram copiados/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Próxima' })).toBeNull();
  });
});

describe('E014 e E015: o motivo da funcao chega ao operador', () => {
  const recusa = (corpo: unknown, status: number) =>
    new FunctionsHttpError(new Response(JSON.stringify(corpo), { status }));

  it.each([403, 422])('recusa %i mostra o motivo devolvido', async (status) => {
    await expect(mensagemDeErro(recusa({ error: 'Motivo em portugues' }, status), 'padrao')).resolves.toBe(
      'Motivo em portugues',
    );
  });

  it('circuito aberto diz quando tentar e que nada se perdeu', async () => {
    const texto = await mensagemDeErro(recusa({ error: 'x, tente em 42s', circuito_aberto: true }, 503));
    expect(texto).toContain('cerca de 42 segundos');
    expect(parseOrderError(texto).description).toContain('continua na tela');
  });

  it('integracao desligada tem texto proprio', async () => {
    const texto = await mensagemDeErro(recusa({ error: 'x', integracao_desativada: true }, 503));
    expect(parseOrderError(texto).description).toContain('operação desligou a integração');
  });
});
