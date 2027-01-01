/**
 * Dois defeitos no mesmo bloco: o aviso de falha ao atualizar era renderizado
 * DUAS vezes no mesmo return (LiveMapPage.tsx:178 e :260) — aparecia em duplicata
 * na tela — e nenhuma das copias tinha role, entao a tela mudava em silencio para
 * quem usa leitor de tela. WCAG 4.1.3.
 */
import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

const { carregar } = vi.hoisted(() => ({ carregar: vi.fn() }));

vi.mock('@/lib/activeDeliveries', () => ({
  carregarActiveDeliveries: carregar,
  assinarActiveDeliveries: () => () => {},
  resetActiveDeliveriesCache: () => {},
  definirRealtimeDoMapa: () => {},
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    channel: vi.fn(() => ({ on: vi.fn().mockReturnThis(), subscribe: vi.fn() })),
    removeChannel: vi.fn(),
    functions: { invoke: vi.fn() },
  },
}));

vi.mock('@/utils/logger', () => ({
  logger: { error: vi.fn(), info: vi.fn(), warn: vi.fn(), debug: vi.fn() },
}));

vi.mock('@/hooks/useFeatureFlags', () => ({
  useFeatureFlag: () => ({ isEnabled: true, isLoading: false }),
}));

vi.mock('@/components/map/LiveMap', () => ({ LiveMap: () => <div data-testid="live-map" /> }));

vi.mock('@/hooks/useMapProviderPolicy', () => ({
  useTilesProvider: () => ({ data: null, isLoading: true }),
}));

import { LiveMapPage } from '../LiveMapPage';

describe('LiveMapPage — aviso de falha ao atualizar', () => {
  it('aparece uma vez so, e anunciado', async () => {
    // null = falha. O fetchError so liga pelo refresh manual: a assinatura
    // (assinarActiveDeliveries) limpa o erro a cada entrega recebida.
    carregar.mockResolvedValue(null);
    render(<LiveMapPage />);
    fireEvent.click(screen.getByLabelText('Atualizar entregas'));

    const avisos = await screen.findAllByText(/Falha ao atualizar dados/);
    // Era 2: o mesmo erro estava em dois blocos do mesmo return.
    expect(avisos).toHaveLength(1);

    const alertas = screen.getAllByRole('alert');
    expect(alertas).toHaveLength(1);
    expect(alertas[0].textContent).toMatch(/Falha ao atualizar dados/);
  });

  it('sem falha, nao ha aviso nenhum', async () => {
    carregar.mockResolvedValue([]);
    render(<LiveMapPage />);
    fireEvent.click(screen.getByLabelText('Atualizar entregas'));

    await waitFor(() => expect(screen.getByTestId('live-map')).toBeTruthy());
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText(/Falha ao atualizar dados/)).toBeNull();
  });
});
