import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

/**
 * O hook lia `cache_status` (uma linha por view) e nenhuma tela o chamava: nao
 * havia historico de execucoes nem a mensagem de erro de um refresh que falhou.
 */
const historicoMock = vi.fn();
vi.mock('@/hooks/useCacheViews', () => ({
  useCacheRefreshHistory: () => historicoMock(),
}));

import { CacheRefreshHistoryCard } from '../CacheRefreshHistoryCard';

describe('CacheRefreshHistoryCard', () => {
  it('lista as execuções com duração, origem e erro', () => {
    historicoMock.mockReturnValue({
      data: [
        {
          id: 'log-1',
          view_name: 'driver_stats_cache',
          refresh_started_at: new Date().toISOString(),
          refresh_completed_at: new Date().toISOString(),
          refresh_duration_ms: 2500,
          row_count: 1234,
          status: 'failed',
          error_message: 'deadlock detected',
          triggered_by: 'cron',
        },
      ],
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    });
    render(<CacheRefreshHistoryCard />);

    expect(screen.getByText('driver_stats_cache')).toBeTruthy();
    expect(screen.getByText('falha')).toBeTruthy();
    expect(screen.getByText('2.5s')).toBeTruthy();
    expect(screen.getByText('1.234 linhas')).toBeTruthy();
    expect(screen.getByText('por cron')).toBeTruthy();
    expect(screen.getByText('deadlock detected')).toBeTruthy();
  });

  it('sem execução registrada mostra o estado vazio', () => {
    historicoMock.mockReturnValue({
      data: [],
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    });
    render(<CacheRefreshHistoryCard />);
    expect(screen.getByText(/Nenhuma atualização registrada ainda/u)).toBeTruthy();
  });
});
