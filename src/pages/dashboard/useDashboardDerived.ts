import { useMemo } from 'react';
import type { useRecentOrders } from '@/hooks/useRecentOrders';

import { RISK_HIGH_FROM } from '@/lib/riskLevel';
import type { Alert, DashboardStats, DriverApproval } from '@/types';
import { defaultStats } from './constants';
import { STATUS_IN_PROGRESS } from '../../../supabase/functions/_shared/order-status-vocabulary';

export type DashboardDerivedInput = {
  ordersData: ReturnType<typeof useRecentOrders>['data'];
  approvals: DriverApproval[];
  alerts: Alert[] | undefined;
  stats: DashboardStats | undefined;
  nowTick: number;
};

export function useDashboardDerived({
  ordersData,
  approvals,
  alerts,
  stats,
  nowTick,
}: DashboardDerivedInput) {
  // Compute sparklines from real order data
  const ordersSparkline = useMemo(() => {
    const orders = ordersData?.orders ?? [];
    if (orders.length === 0) return [0, 0, 0, 0, 0];
    const now = nowTick;
    return [4, 3, 2, 1, 0].map((hoursAgo) => {
      const from = now - (hoursAgo + 1) * 3600000;
      const to = now - hoursAgo * 3600000;
      return orders.filter((o) => {
        const t = new Date(o.createdAt).getTime();
        return t >= from && t < to;
      }).length;
    });
  }, [ordersData, nowTick]);

  const completionSparkline = useMemo(() => {
    const orders = ordersData?.orders ?? [];
    if (orders.length === 0) return [0, 0, 0, 0, 0];
    const now = nowTick;
    return [4, 3, 2, 1, 0].map((hoursAgo) => {
      const from = now - (hoursAgo + 1) * 3600000;
      const to = now - hoursAgo * 3600000;
      return orders.filter((o) => {
        const t = new Date(o.createdAt).getTime();
        return t >= from && t < to && o.status === 'COMPLETED';
      }).length;
    });
  }, [ordersData, nowTick]);

  // Compute dynamic counts from real data
  const highRiskDriversCount = useMemo(() => {
    // Faixa unica (docs/agentes/regras-dominio.md): score vai de 0 a 10, nao de 0 a 100.
    return approvals.filter((a) => a.riskScore >= RISK_HIGH_FROM).length;
  }, [approvals]);

  const nearSLACount = useMemo(() => {
    // Orders that are active and close to estimated delivery
    const activeOrders =
      ordersData?.orders?.filter(
        (o) => (STATUS_IN_PROGRESS as readonly string[]).includes(o.status) && o.estimatedDelivery,
      ) ?? [];
    const now = nowTick;
    return activeOrders.filter((o) => {
      const eta = new Date(o.estimatedDelivery!).getTime();
      const remaining = eta - now;
      return remaining > 0 && remaining < 30 * 60 * 1000; // within 30 min
    }).length;
  }, [ordersData, nowTick]);

  // Dynamic prediction based on current data
  const s = stats ?? defaultStats;
  const predictionText = useMemo(() => {
    const hour = new Date().getHours();
    const nextHours = `${hour}h-${hour + 2}h`;
    const estimatedOrders = Math.max(Math.round(s.totalOrders / 12), s.activeDeliveries + 5);
    return `Com base no histórico, esperamos ~${estimatedOrders} pedidos nas próximas 2 horas (${nextHours}).`;
  }, [s.totalOrders, s.activeDeliveries]);

  const predictionConfidence = useMemo(() => {
    return s.totalOrders > 50 ? 85 : s.totalOrders > 10 ? 65 : 40;
  }, [s.totalOrders]);

  const predictionRecommendation = useMemo(() => {
    if (s.activeDeliveries > s.activeDrivers * 2) {
      return `Demanda alta! Considere ativar mais ${Math.ceil(s.activeDeliveries / 3)} motoristas.`;
    }
    if (s.pendingApprovals > 3) {
      return `${s.pendingApprovals} aprovações pendentes requerem atenção imediata.`;
    }
    return 'Operação estável. Monitore o dashboard para mudanças.';
  }, [s]);

  // Build recent events from real data
  const recentEvents = useMemo(() => {
    const events: Array<{
      id: string;
      time: Date;
      type: 'delivery' | 'alert' | 'approval';
      title: string;
      description: string;
    }> = [];

    // Add recent orders as delivery events
    const recentOrdersList = ordersData?.orders?.slice(0, 2) ?? [];
    recentOrdersList.forEach((order) => {
      events.push({
        id: `order-${order.id}`,
        time: new Date(order.updatedAt || order.createdAt),
        type: 'delivery',
        title: `Pedido ${order.lalamoveId} — ${order.status}`,
        description: order.customerName || 'Cliente',
      });
    });

    // Add pending approvals
    const recentApprovals = approvals.slice(0, 1);
    recentApprovals.forEach((a) => {
      events.push({
        id: `approval-${a.id}`,
        time: new Date(a.requestedAt),
        type: 'approval',
        title: 'Nova aprovação pendente',
        description: a.driver?.name || 'Motorista',
      });
    });

    // Add recent alerts
    const recentAlerts = (alerts ?? []).filter((a) => !a.isRead).slice(0, 1);
    recentAlerts.forEach((a) => {
      events.push({
        id: `alert-${a.id}`,
        time: new Date(a.createdAt),
        type: 'alert',
        title: a.title,
        description: a.message,
      });
    });

    return events.sort((a, b) => b.time.getTime() - a.time.getTime()).slice(0, 5);
  }, [ordersData, approvals, alerts]);

  return {
    ordersSparkline,
    completionSparkline,
    highRiskDriversCount,
    nearSLACount,
    predictionText,
    predictionConfidence,
    predictionRecommendation,
    recentEvents,
  };
}
