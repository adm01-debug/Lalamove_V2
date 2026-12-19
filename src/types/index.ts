import type { Database } from '@/integrations/supabase/types';

// Etapa 228: Order/Driver/Alert vem do schema gerado do banco, nao de interface escrita a mao.
// Cada campo e obrigado a existir como coluna (snake_case -> camelCase) na tabela: renomear,
// remover ou trocar o tipo de uma coluna no banco quebra `tsc` aqui, e nao em producao.
type LinhaBanco<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Row'];

type CamelCase<S extends string> = S extends `${infer Inicio}_${infer Resto}`
  ? `${Inicio}${Capitalize<CamelCase<Resto>>}`
  : S;

type ColunasCamel<Row> = { [K in keyof Row as CamelCase<K & string>]: Row[K] };

// Coluna anulavel no banco vira campo opcional no app (o front testa `?`/`undefined`).
type NulosComoOpcionais<T> = {
  [K in keyof T as null extends T[K] ? never : K]: T[K];
} & {
  [K in keyof T as null extends T[K] ? K : never]?: Exclude<T[K], null>;
};

type DerivarDoBanco<
  Tabela extends keyof Database['public']['Tables'],
  Campos extends keyof ColunasCamel<LinhaBanco<Tabela>>,
  Sobrescritas extends Partial<Record<Campos, unknown>> = Record<never, never>,
> = Omit<NulosComoOpcionais<Pick<ColunasCamel<LinhaBanco<Tabela>>, Campos>>, keyof Sobrescritas> &
  Sobrescritas;

export type Order = DerivarDoBanco<
  'lalamove_orders',
  | 'id'
  | 'lalamoveId'
  | 'internalOrderId'
  | 'status'
  | 'pickupAddress'
  | 'deliveryAddress'
  | 'customerName'
  | 'customerPhone'
  | 'scheduledAt'
  | 'estimatedDelivery'
  | 'actualDelivery'
  | 'driverId'
  | 'driverLalamoveId'
  | 'driverName'
  | 'driverPhone'
  | 'vehicleType'
  | 'totalCost'
  | 'currency'
  | 'tags'
  | 'supplierContact'
  | 'autoNotifySupplier'
  | 'stalledThresholdMinutes'
  | 'routeDeviationThresholdMinutes'
  | 'requiresPod'
  | 'podReceived'
  | 'shareLink'
  | 'createdAt'
  | 'updatedAt',
  {
    /** `timestamptz` no banco chega como string ISO; no dominio e Date. */
    scheduledAt: Date;
    estimatedDelivery?: Date;
    actualDelivery?: Date;
    customerPhone: string;
    /** `lalamove_orders.tags` aceita null no banco; o app sempre trata como lista. */
    tags: string[];
    createdAt: Date;
    updatedAt: Date;
  }
>;

// Etapa 176: enums da entidade vem do schema gerado (fonte unica). Antes eram uniões
// manuais: qualquer valor novo no banco ficava de fora destes tipos sem aviso.
type Enums = Database['public']['Enums'];

export type OrderStatus = Enums['order_status'];

export type VehicleType = Enums['vehicle_type'];

export type Driver = DerivarDoBanco<
  'drivers',
  | 'id'
  | 'lalamoveId'
  | 'name'
  | 'phone'
  | 'photoUrl'
  | 'vehicleType'
  | 'vehiclePlate'
  | 'riskScore'
  | 'status'
  | 'totalDeliveries'
  | 'completedDeliveries'
  | 'rating'
  | 'lastActiveAt'
  | 'createdAt',
  {
    lalamoveId: string;
    phone: string;
    vehiclePlate: string;
    riskScore: number;
    totalDeliveries: number;
    completedDeliveries: number;
    rating: number;
    lastActiveAt: Date;
    createdAt: Date;
  }
> & {
  incidents: DriverIncident[];
};

export type DriverStatus = Enums['driver_status'];

export interface DriverIncident {
  id: string;
  driverId: string;
  type: IncidentType;
  description: string;
  severity: IncidentSeverity;
  orderId?: string;
  createdAt: Date;
}

export type IncidentType = Enums['incident_type'];

export type IncidentSeverity = Enums['incident_severity'];

export type AlertSeverity = Enums['alert_severity'];

export type DeliveryOutcome = Enums['delivery_outcome'];

export type ApprovalPriority = Enums['approval_priority'];

export interface DriverApproval {
  id: string;
  driverId: string;
  driver?: Driver;
  orderId: string;
  order?: Order;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  riskScore: number;
  riskFactors: string[];
  requestedAt: Date;
  reviewedAt?: Date;
  reviewedBy?: string;
  notes?: string;
  approvalPriority?: ApprovalPriority;
}

export type Alert = DerivarDoBanco<
  'alerts',
  | 'id'
  | 'type'
  | 'severity'
  | 'title'
  | 'message'
  | 'orderId'
  | 'driverId'
  | 'isRead'
  | 'createdAt'
  | 'acknowledgedAt',
  {
    isRead: boolean;
    createdAt: Date;
    acknowledgedAt?: Date;
  }
>;

// Espelha o enum `alert_type` do banco (src/integrations/supabase/types.ts). Antes era uma
// lista local de 7 valores e ficou defasado: alertas reais de produção (MISSING_POD,
// DRIVER_APPROACHING_PICKUP, DRIVER_NO_CONFIRMATION...) chegavam sem rótulo e sem ícone.
export type AlertType = Enums['alert_type'];

export interface TrackingPoint {
  orderId: string;
  driverId: string;
  latitude: number;
  longitude: number;
  heading: number;
  speed: number;
  timestamp: Date;
}

export interface DashboardStats {
  totalOrders: number;
  activeDeliveries: number;
  completedToday: number;
  pendingApprovals: number;
  alertsCount: number;
  avgDeliveryTime: number;
  onTimeRate: number;
  activeDrivers: number;
}
