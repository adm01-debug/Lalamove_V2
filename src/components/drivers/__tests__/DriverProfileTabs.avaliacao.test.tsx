import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';

/**
 * `useLatestDriverEvaluation` nao tinha leitor: `useCreateEvaluation` ja
 * invalidava `['driver-evaluation-latest', driverId]` (useDriverEvaluations.ts:118)
 * para ninguem, e a aba Visao Geral mostrava so a nota externa da Lalamove.
 */
const latestMock = vi.fn();

vi.mock('@/hooks/useDriverEvaluations', () => ({
  useLatestDriverEvaluation: (driverId: string) => latestMock(driverId),
}));

vi.mock('@/hooks/useIncidents', () => ({
  useDriverIncidents: () => ({ data: [], isLoading: false, isError: false, error: null, refetch: vi.fn() }),
}));

vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: vi.fn() } }));

import { OverviewTab } from '../DriverProfileTabs';
import type { DriverWithIncidents } from '@/hooks/useDrivers';

const driver = {
  id: 'drv-1',
  name: 'Jose da Silva',
  status: 'APPROVED',
  totalDeliveries: 10,
  completedDeliveries: 9,
  rating: 4.5,
  incidentCount: 0,
  blacklistReason: null,
} as unknown as DriverWithIncidents;

function renderTab() {
  return render(
    <OverviewTab driver={driver} completionRate={90} failureRate={10} failedDeliveries={1} />,
  );
}

describe('OverviewTab — última avaliação de risco', () => {
  beforeEach(() => latestMock.mockReset());

  it('consulta pelo id do motorista e mostra nível, nota e motivos', () => {
    latestMock.mockReturnValue({
      data: {
        riskLevel: 'HIGH',
        riskScore: 72.5,
        riskReasons: ['3 incidentes nos ultimos 30 dias'],
        recommendation: 'Revisar antes de novas entregas',
        actionRequired: 'Analise manual',
        autoBlocked: false,
        requiresManual: true,
        evaluatedAt: new Date('2026-12-16T10:00:00Z'),
      },
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    });
    renderTab();

    expect(latestMock).toHaveBeenCalledWith('drv-1');
    expect(screen.getByText('Risco Alto')).toBeTruthy();
    expect(screen.getByText('72.5')).toBeTruthy();
    expect(screen.getByText('3 incidentes nos ultimos 30 dias')).toBeTruthy();
    expect(screen.getByText('Exige análise manual')).toBeTruthy();
  });

  it('motorista nunca avaliado mostra o estado vazio, não erro', () => {
    latestMock.mockReturnValue({
      data: null,
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    });
    renderTab();
    expect(screen.getByText(/ainda não avaliado/u)).toBeTruthy();
  });
});
