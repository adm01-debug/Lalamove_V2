// Use displayStats after loading guard
export const defaultStats = {
  totalOrders: 0,
  activeDeliveries: 0,
  completedToday: 0,
  pendingApprovals: 0,
  alertsCount: 0,
  avgDeliveryTime: 0,
  onTimeRate: 0,
  activeDrivers: 0,
};

// Nomes legíveis dos KPIs de useDashboardStats para o aviso de falha parcial.
export const KPI_LABELS: Record<string, string> = {
  totalOrders: 'pedidos totais',
  activeDeliveries: 'entregas ativas',
  completedToday: 'concluídos hoje',
  pendingApprovals: 'aprovações pendentes',
  alertsCount: 'alertas',
  activeDrivers: 'motoristas ativos',
  deliveryTimes: 'tempos de entrega',
};
