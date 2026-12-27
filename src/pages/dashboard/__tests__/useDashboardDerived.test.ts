import { describe, expect, it } from 'vitest';
import { renderHook } from '@testing-library/react';

import { useDashboardDerived } from '../useDashboardDerived';
import type { DriverApproval } from '@/types';

function approval(riskScore: number): DriverApproval {
  return { id: `a-${riskScore}`, riskScore } as DriverApproval;
}

function countHighRisk(scores: number[]) {
  const { result } = renderHook(() =>
    useDashboardDerived({
      ordersData: undefined,
      approvals: scores.map(approval),
      alerts: undefined,
      stats: undefined,
      nowTick: Date.now(),
    }),
  );
  return result.current.highRiskDriversCount;
}

describe('useDashboardDerived — motoristas de alto risco', () => {
  // `risk_score` vai de 0 a 10 (RISK_HIGH_FROM = 5). Comparar com 70 deixava o
  // cartao em 0 para sempre.
  it('conta HIGH e CRITICAL na escala 0-10', () => {
    expect(countHighRisk([0, 2.5, 4.9, 5, 7.4, 7.5, 9])).toBe(4);
  });

  it('nao conta ninguem quando todos estao abaixo do corte', () => {
    expect(countHighRisk([0, 1, 4.9])).toBe(0);
  });
});

describe('useDashboardDerived — pedidos perto do SLA', () => {
  it('conta todo pedido com motorista e ignora quem ainda nao tem', () => {
    const now = Date.now();
    const estimatedDelivery = new Date(now + 10 * 60_000).toISOString();
    const orders = ['MATCHED', 'ON_GOING', 'PICKED_UP', 'DELIVERING', 'PENDING', 'COMPLETED'].map(
      (status) => ({ id: status, status, estimatedDelivery, createdAt: estimatedDelivery }),
    );
    const { result } = renderHook(() =>
      useDashboardDerived({
        ordersData: { orders } as unknown as Parameters<typeof useDashboardDerived>[0]['ordersData'],
        approvals: [],
        alerts: undefined,
        stats: undefined,
        nowTick: now,
      }),
    );
    expect(result.current.nearSLACount).toBe(4);
  });
});
