import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

const { fetchOrders, fetchPendingApprovals, fetchDrivers, fetchActiveAlerts } = vi.hoisted(() => ({
  fetchOrders: vi.fn().mockResolvedValue({ orders: [], totalCount: 0, page: 1, pageSize: 20, totalPages: 1 }),
  fetchPendingApprovals: vi.fn().mockResolvedValue({ approvals: [], totalCount: 0, page: 1, pageSize: 20, totalPages: 1 }),
  fetchDrivers: vi.fn().mockResolvedValue([]),
  fetchActiveAlerts: vi.fn().mockResolvedValue([]),
}));

vi.mock('@/hooks/useRecentOrders', () => ({ fetchOrders }));
vi.mock('@/hooks/usePendingApprovals', () => ({ fetchPendingApprovals }));
vi.mock('@/hooks/useDrivers', () => ({ fetchDrivers }));
vi.mock('@/hooks/useActiveAlerts', () => ({ fetchActiveAlerts }));
vi.mock('@/pages/OrdersPage', () => ({}));
vi.mock('@/pages/ApprovalsPage', () => ({}));
vi.mock('@/pages/DriversPage', () => ({}));
vi.mock('@/pages/AlertsPage', () => ({}));

import { usePrefetch } from '../usePrefetch';

function wrapperPara(qc: QueryClient) {
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={qc}>{children}</QueryClientProvider>
  );
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('requestIdleCallback', (cb: () => void) => { cb(); return 1; });
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => { cb(0); return 1; });
  vi.stubGlobal('cancelAnimationFrame', () => {});
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe('usePrefetch prepara o dado da rota (item 628 / UX-070)', () => {
  it('hover em /orders busca a primeira pagina e deixa no cache da query da tela', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { result } = renderHook(() => usePrefetch(), { wrapper: wrapperPara(qc) });

    act(() => {
      result.current.prefetch('/orders');
      vi.advanceTimersByTime(100);
    });

    await vi.waitFor(() => expect(fetchOrders).toHaveBeenCalledWith(1, 'ALL', undefined, 20));
    await vi.waitFor(() => expect(qc.getQueryData(['recent-orders', 1, 'ALL', undefined, 20])).toEqual({
      orders: [], totalCount: 0, page: 1, pageSize: 20, totalPages: 1,
    }));
  });

  it('hover em /approvals busca a fila pendente', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { result } = renderHook(() => usePrefetch(), { wrapper: wrapperPara(qc) });

    act(() => {
      result.current.prefetch('/approvals');
      vi.advanceTimersByTime(100);
    });

    await vi.waitFor(() => expect(fetchPendingApprovals).toHaveBeenCalledWith(1));
    await vi.waitFor(() => expect(qc.getQueryData(['pending-approvals', 1])).toBeTruthy());
  });

  it('rota sem query declarada continua so baixando o codigo', async () => {
    const qc = new QueryClient();
    const { result } = renderHook(() => usePrefetch(), { wrapper: wrapperPara(qc) });

    act(() => {
      result.current.prefetch('/heatmap');
      vi.advanceTimersByTime(100);
    });

    await vi.waitFor(() => expect(result.current.isPrefetched('/heatmap')).toBe(true));
    expect(fetchOrders).not.toHaveBeenCalled();
  });
});
