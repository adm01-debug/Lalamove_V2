import { logger } from '@/utils/logger';
import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { computeOnTimeRate } from '@/lib/onTimeRate';

export interface PredictiveAlert {
  id: string;
  type: "driver_risk" | "delivery_delay" | "sla_breach" | "capacity_issue" | "area_hotspot" | "driver_stopped" | "route_deviation";
  title: string;
  description: string;
  probability: number;
  impact: "low" | "medium" | "high" | "critical";
  timeframe: string;
  recommendation: string;
  affectedEntities?: string[];
  dataPoints?: { label: string; value: string | number }[];
  lalamoveOrderId?: string;
}

interface AnalysisData {
  driversAtRisk: number;
  pendingApprovals: number;
  activeDeliveries: number;
  recentIncidents: number;
  avgDelay: number;
  onTimeRate: number | null;
  stalledDrivers: Array<{ id: string; minutes: number; orderId: string; lalamoveId: string }>;
  offRouteDrivers: Array<{ id: string; deviation: number; orderId: string; lalamoveId: string }>;
}

async function fetchAnalysisData(): Promise<AnalysisData> {
  const [driversResult, approvalsResult, ordersResult, incidentsResult, alertsResult] = await Promise.all([
    supabase.from("drivers").select("id, risk_score, risk_level, failure_rate").in("risk_level", ["HIGH", "CRITICAL"]).limit(50),
    supabase.from("driver_approval_queue").select("id, risk_score").eq("status", "PENDING").limit(50),
    // Etapa 106: so as colunas que o calculo de pontualidade e o cruzamento com
    // os alertas usam — a tabela tem 72 colunas e aqui trafegavam todas.
    supabase.from("lalamove_orders").select("id, status, actual_delivery, estimated_delivery, scheduled_at, delay_minutes, driver_id, lalamove_id").in("status", ["ON_GOING", "PICKED_UP", "MATCHED"]).limit(100),
    supabase.from("driver_incidents").select("id, severity, created_at").eq("resolved", false).gte("created_at", new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()).limit(50),
    // Fonte unica do estado real do motorista: o que a edge check-driver-alerts grava.
    // O limiar cadastrado no pedido e tolerancia, nao a medicao.
    supabase.from("alerts").select("id, type, order_id, driver_id, metadata, created_at").in("type", ["DRIVER_STOPPED", "ROUTE_DEVIATION"]).eq("is_dismissed", false).limit(100),
  ]);

  const orders = ordersResult.data || [];
  const avgDelay = orders.length > 0 ? orders.reduce((acc, o) => acc + (o.delay_minutes || 0), 0) / orders.length : 0;

  // Motoristas parados e fora de rota vem dos alertas ABERTOS do Guardian: e a unica
  // fonte que mede o estado real. Limiar cadastrado no pedido nao e medicao.
  const porPedido = new Map(orders.map(o => [o.id as string, o]));
  const alertas = alertsResult.data || [];

  const stalledDrivers = alertas
    .filter(a => a.type === 'DRIVER_STOPPED')
    .map(a => {
      const pedido = a.order_id ? porPedido.get(a.order_id) : undefined;
      const meta = (a.metadata ?? {}) as Record<string, unknown>;
      const minutos = typeof meta.stopped_minutes === 'number' ? meta.stopped_minutes : 0;
      return {
        id: (a.driver_id as string) || (pedido?.driver_id as string) || 'unknown',
        minutes: minutos,
        orderId: a.order_id ?? '',
        lalamoveId: (pedido?.lalamove_id as string) || a.order_id || '',
      };
    });

  const offRouteDrivers = alertas
    .filter(a => a.type === 'ROUTE_DEVIATION')
    .map(a => {
      const pedido = a.order_id ? porPedido.get(a.order_id) : undefined;
      const meta = (a.metadata ?? {}) as Record<string, unknown>;
      const desvio = typeof meta.deviation_km === 'number' ? meta.deviation_km : 0;
      return {
        id: (a.driver_id as string) || (pedido?.driver_id as string) || 'unknown',
        deviation: desvio,
        orderId: a.order_id ?? '',
        lalamoveId: (pedido?.lalamove_id as string) || a.order_id || '',
      };
    });

  return {
    driversAtRisk: (driversResult.data || []).length,
    pendingApprovals: (approvalsResult.data || []).length,
    activeDeliveries: orders.length,
    recentIncidents: (incidentsResult.data || []).length,
    avgDelay: avgDelay,
    onTimeRate: computeOnTimeRate(orders),
    stalledDrivers,
    offRouteDrivers
  };
}

export { fetchAnalysisData };

function generatePredictions(data: AnalysisData): PredictiveAlert[] {
  const alerts: PredictiveAlert[] = [];

  if (data.driversAtRisk > 3) {
    alerts.push({
      id: "pred-driver-risk", type: "driver_risk",
      title: "Alto Risco de Problemas com Motoristas",
      description: `${data.driversAtRisk} motoristas estão em categorias de risco elevado.`,
      probability: Math.min(65 + data.driversAtRisk * 5, 95),
      impact: data.driversAtRisk > 10 ? "critical" : "high",
      timeframe: "Próximas 24h",
      recommendation: "Revise os motoristas de alto risco e considere suspensões preventivas.",
      affectedEntities: [`${data.driversAtRisk} motoristas`],
      dataPoints: [{ label: "Motoristas em risco", value: data.driversAtRisk }, { label: "Incidentes recentes", value: data.recentIncidents }],
    });
  }

  if (data.onTimeRate !== null && data.onTimeRate < 90) {
    alerts.push({
      id: "pred-sla-breach", type: "sla_breach",
      title: "Risco de Violação de SLA",
      description: `Pontualidade atual em ${data.onTimeRate}%. Tendência de atrasos pode resultar em violações.`,
      probability: Math.min(100 - data.onTimeRate + 10, 90),
      impact: data.onTimeRate < 80 ? "critical" : "high",
      timeframe: "Próximas 4h",
      recommendation: "Priorize entregas atrasadas e aloque motoristas adicionais.",
      dataPoints: [{ label: "Pontualidade atual", value: `${data.onTimeRate}%` }, { label: "Atraso médio", value: `${Math.round(data.avgDelay)}min` }],
    });
  }

  if (data.pendingApprovals > 5 && data.activeDeliveries > 20) {
    alerts.push({
      id: "pred-capacity", type: "capacity_issue",
      title: "Gargalo de Capacidade Previsto",
      description: `${data.pendingApprovals} aprovações pendentes com ${data.activeDeliveries} entregas ativas.`,
      probability: Math.min(50 + data.pendingApprovals * 3, 85),
      impact: "medium", timeframe: "Próximas 2h",
      recommendation: "Acelere aprovações pendentes e monitore a fila.",
      affectedEntities: [`${data.pendingApprovals} aprovações`, `${data.activeDeliveries} entregas`],
      dataPoints: [{ label: "Aprovações pendentes", value: data.pendingApprovals }, { label: "Entregas ativas", value: data.activeDeliveries }],
    });
  }

  if (data.avgDelay > 20) {
    alerts.push({
      id: "pred-delay", type: "delivery_delay",
      title: "Padrão de Atrasos Detectado",
      description: `Atraso médio de ${Math.round(data.avgDelay)} minutos está acima do normal.`,
      probability: 75, impact: data.avgDelay > 30 ? "high" : "medium",
      timeframe: "Em andamento",
      recommendation: "Verifique condições de tráfego e redistribua entregas.",
      dataPoints: [{ label: "Atraso médio", value: `${Math.round(data.avgDelay)}min` }, { label: "Entregas ativas", value: data.activeDeliveries }],
    });
  }

  if (data.recentIncidents > 3) {
    alerts.push({
      id: "pred-hotspot", type: "area_hotspot",
      title: "Área Problemática Identificada",
      description: `${data.recentIncidents} incidentes recentes sugerem problemas recorrentes.`,
      probability: 60, impact: "medium", timeframe: "Últimos 7 dias",
      recommendation: "Analise o mapa de calor para identificar áreas específicas.",
      dataPoints: [{ label: "Incidentes recentes", value: data.recentIncidents }],
    });
  }

  if (data.stalledDrivers.length > 0) {
    const mainStalled = data.stalledDrivers[0];
    alerts.push({
      id: `pred-stalled-${mainStalled.orderId}`,
      type: "driver_stopped",
      title: "Motorista Imobilizado Detectado",
      description: `Motorista no pedido ${mainStalled.lalamoveId} está parado há ${mainStalled.minutes} min.`,
      probability: 90,
      impact: mainStalled.minutes > 30 ? "high" : "medium",
      timeframe: "Imediato",
      recommendation: "Entre em contato com o motorista para verificar problemas técnicos ou de segurança.",
      lalamoveOrderId: mainStalled.orderId,
      dataPoints: [
        { label: "Tempo Parado", value: `${mainStalled.minutes} min` },
        { label: "Pedido", value: mainStalled.lalamoveId }
      ],
    });
  }

  if (data.offRouteDrivers.length > 0) {
    const mainOffRoute = data.offRouteDrivers[0];
    alerts.push({
      id: `pred-offroute-${mainOffRoute.orderId}`,
      type: "route_deviation",
      title: "Risco de Desvio de Rota",
      description: `Motorista no pedido ${mainOffRoute.lalamoveId} apresenta padrão de desvio significativo (${mainOffRoute.deviation} min de impacto).`,
      probability: 95,
      impact: "critical",
      timeframe: "Imediato",
      recommendation: "O motorista apresenta um atraso por desvio de rota. Verifique o mapa e contate o motorista.",
      lalamoveOrderId: mainOffRoute.orderId,
      dataPoints: [
        { label: "Atraso de Desvio", value: `${mainOffRoute.deviation} min` },
        { label: "Pedido", value: mainOffRoute.lalamoveId }
      ],
    });
  }

  if (alerts.length === 0) {
    alerts.push({
      id: "pred-healthy", type: "sla_breach",
      title: "Sistema Operando Normalmente",
      description: "Nenhum risco significativo detectado.",
      probability: 5, impact: "low", timeframe: "Atual",
      recommendation: "Mantenha as práticas atuais.",
      dataPoints: [{ label: "Pontualidade", value: `data.onTimeRate === null ? "sem dados" : ${data.onTimeRate}%` }, { label: "Entregas ativas", value: data.activeDeliveries }],
    });
  }

  return alerts.sort((a, b) => b.probability - a.probability);
}

export function usePredictiveAnalysis() {
  const [predictions, setPredictions] = useState<PredictiveAlert[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [error, setError] = useState<string | null>(null);

  const runAnalysis = async (isRefresh = false) => {
    try {
      if (isRefresh) setIsRefreshing(true);
      else setIsLoading(true);
      setError(null);
      const data = await fetchAnalysisData();
      const newPredictions = generatePredictions(data);
      setPredictions(newPredictions);
      setLastUpdated(new Date());
    } catch (err) {
      logger.error("Prediction error:", err);
      setError("Erro ao gerar predições. Tente novamente.");
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    runAnalysis();
    const interval = setInterval(() => runAnalysis(true), 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  return { predictions, isLoading, isRefreshing, lastUpdated, error, refresh: () => runAnalysis(true) };
}
