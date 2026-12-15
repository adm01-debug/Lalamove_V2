import type { Database } from '@/integrations/supabase/types';

export interface Order {
  id: string;
  lalamoveId: string;
  internalOrderId?: string;
  status: OrderStatus;
  pickupAddress: string;
  deliveryAddress: string;
  customerName: string;
  customerPhone: string;
  scheduledAt: Date;
  estimatedDelivery?: Date;
  actualDelivery?: Date;
  driverId?: string;
  /** `drivers.lalamove_id`: o único identificador que a Lalamove e a UAPI aceitam. */
  driverLalamoveId?: string;
  driverName?: string;
  driverPhone?: string;
  vehicleType: VehicleType;
  totalCost: number;
  currency: string;
  tags: string[];
  /** `lalamove_orders.supplier_contact`: telefone do fornecedor para aviso manual. */
  supplierContact?: string;
  /** `lalamove_orders.auto_notify_supplier`: aviso de parada ao fornecedor e automatico. */
  autoNotifySupplier?: boolean;
  /** `lalamove_orders.stalled_threshold_minutes`: limiar configurado de parada. */
  stalledThresholdMinutes?: number;
  route_deviation_threshold_minutes?: number;
  /** `lalamove_orders.requires_pod`: o pedido exige comprovante fotografico de entrega. */
  requiresPod?: boolean;
  /** `lalamove_orders.pod_received`: o comprovante ja foi recebido. */
  podReceived?: boolean;
  shareLink?: string;
  createdAt: Date;
  updatedAt: Date;
}

// Etapa 176: enums da entidade vem do schema gerado (fonte unica). Antes eram uniões
// manuais: qualquer valor novo no banco ficava de fora destes tipos sem aviso.
type Enums = Database['public']['Enums'];

export type OrderStatus = Enums['order_status'];

export type VehicleType = Enums['vehicle_type'];

export interface Driver {
  id: string;
  lalamoveId: string;
  name: string;
  phone: string;
  photoUrl?: string;
  vehicleType: VehicleType;
  vehiclePlate: string;
  riskScore: number;
  status: DriverStatus;
  totalDeliveries: number;
  completedDeliveries: number;
  rating: number;
  incidents: DriverIncident[];
  lastActiveAt: Date;
  createdAt: Date;
}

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

export interface Alert {
  id: string;
  type: AlertType;
  severity: AlertSeverity;
  title: string;
  message: string;
  orderId?: string;
  driverId?: string;
  isRead: boolean;
  createdAt: Date;
  acknowledgedAt?: Date;
}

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
