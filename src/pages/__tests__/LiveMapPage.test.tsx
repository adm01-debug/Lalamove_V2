import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

/** Etapa 229: a pagina do mapa nao pode ter consulta/canal proprios de `active_tracking`. */
const fromMock = vi.fn();

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (...args: unknown[]) => fromMock(...args),
    channel: vi.fn(() => ({ on: vi.fn().mockReturnThis(), subscribe: vi.fn() })),
    removeChannel: vi.fn(),
  },
}));

vi.mock('@/utils/logger', () => ({
  logger: { error: vi.fn(), info: vi.fn(), warn: vi.fn(), debug: vi.fn() },
}));

vi.mock('@/hooks/useFeatureFlags', () => ({
  useFeatureFlag: () => ({ isEnabled: true, isLoading: false }),
}));

vi.mock('@/components/map/LiveMap', () => ({
  LiveMap: () => <div data-testid="live-map" />,
}));

vi.mock('@/hooks/useMapProviderPolicy', () => ({
  useTilesProvider: () => ({ data: null, isLoading: true }),
}));

import { resetActiveDeliveriesCache } from '@/lib/activeDeliveries';
import { LiveMapPage } from '../LiveMapPage';

const linha = {
  id: 't1',
  order_id: 'o1',
  driver_id: 'd1',
  current_latitude: -23.5,
  current_longitude: -46.6,
  is_stopped: false,
  is_on_route: true,
  eta_minutes: 12,
  driver: { name: 'Ana Souza', phone: '1199', vehicle_type: 'CAR' },
  order: {
    lalamove_id: 'L1',
    internal_order_id: null,
    customer_name: 'Cliente Teste',
    pickup_address: 'Rua A',
    delivery_address: 'Rua B',
    status: 'ONGOING',
  },
};

describe('LiveMapPage (etapa 229)', () => {
  beforeEach(() => {
    resetActiveDeliveriesCache();
    fromMock.mockReset();
    fromMock.mockImplementation(() => {
      const promise = Promise.resolve({ data: [linha], error: null });
      const chain: Record<string, unknown> = {
        select: () => chain,
        eq: () => chain,
        order: () => promise,
        then: promise.then.bind(promise),
        catch: promise.catch.bind(promise),
        finally: promise.finally.bind(promise),
      };
      return chain;
    });
  });

  it('mostra a lista vinda da fonte unica sem abrir consulta propria', async () => {
    render(<LiveMapPage />);

    await waitFor(() => expect(screen.getByText('Cliente Teste')).toBeTruthy());
    expect(screen.getByTestId('live-map')).toBeTruthy();

    // Antes da 229 a pagina somava o seu `fetchDeliveries` (a cada 10 s) ao canal da
    // fonte; agora a unica leitura e a da fonte compartilhada. Com a pagina antiga
    // este numero sobe para 2+ (um request por cada origem de dados).
    expect(fromMock.mock.calls.length).toBe(1);
    expect(fromMock).toHaveBeenCalledWith('active_tracking');
  });

  function cadeiaCom(promise: Promise<unknown>) {
    const chain: Record<string, unknown> = {
      select: () => chain,
      eq: () => chain,
      order: () => promise,
      then: promise.then.bind(promise),
      catch: promise.catch.bind(promise),
      finally: promise.finally.bind(promise),
    };
    return chain;
  }

  it('enquanto a fonte nao responde mostra zero e o vazio, e atualiza quando chega o dado', async () => {
    let resolver!: (valor: unknown) => void;
    const pendente = new Promise((resolve) => { resolver = resolve; });
    fromMock.mockImplementation(() => cadeiaCom(pendente));

    render(<LiveMapPage />);

    expect(screen.getByText('0 ativas')).toBeTruthy();
    expect(screen.getByText('Nenhuma entrega ativa no momento')).toBeTruthy();

    resolver({ data: [linha], error: null });

    await waitFor(() => expect(screen.getByText('Cliente Teste')).toBeTruthy());
    expect(screen.getByText('1 ativas')).toBeTruthy();
    expect(screen.queryByText('Nenhuma entrega ativa no momento')).toBeNull();
  });

  it('mostra o vazio quando a fonte responde sem entregas ativas', async () => {
    fromMock.mockImplementation(() => cadeiaCom(Promise.resolve({ data: [], error: null })));

    render(<LiveMapPage />);

    await waitFor(() => expect(fromMock).toHaveBeenCalledTimes(1));
    expect(await screen.findByText('Nenhuma entrega ativa no momento')).toBeTruthy();
    expect(screen.getByText('0 ativas')).toBeTruthy();
    expect(screen.getByTestId('live-map')).toBeTruthy();
  });

  it('mostra o aviso quando a atualizacao manual falha', async () => {
    fromMock.mockImplementation(() => cadeiaCom(Promise.resolve({ data: null, error: { message: 'boom' } })));

    render(<LiveMapPage />);

    fireEvent.click(screen.getByLabelText('Atualizar entregas'));

    const avisos = await screen.findAllByText(/^Falha ao atualizar dados\./);
    expect(avisos.length).toBeGreaterThan(0);
    expect(screen.getAllByText('Tentar agora').length).toBeGreaterThan(0);
  });

  it('avisa quando a carga automatica falha, sem dizer que nao ha entrega', async () => {
    fromMock.mockImplementation(() => cadeiaCom(Promise.resolve({ data: null, error: { message: 'boom' } })));

    render(<LiveMapPage />);

    expect(await screen.findByText(/^Falha ao atualizar dados\./)).toBeTruthy();
    expect(screen.getByText('Não foi possível carregar as entregas')).toBeTruthy();
    expect(screen.queryByText('Nenhuma entrega ativa no momento')).toBeNull();
  });
});
