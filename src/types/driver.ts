// =============================================
// DRIVER TYPES - Baseado no projeto Claude
// =============================================

// Etapa 176: status/prioridade/severidade/tipo de incidente tem uma unica definicao, em
// @/types (derivadas dos enums do banco). Os enums locais tinham valores que o banco nunca
// devolve (ACTIVE, INACTIVE, SUSPENDED, BANNED, DELAY, THEFT, RUDE_BEHAVIOR, WRONG_DELIVERY,
// NO_SHOW, UNSAFE_DRIVING) e eram reexportados como se fossem validos.
import type {
  ApprovalPriority,
  DeliveryOutcome,
  DriverStatus,
  IncidentSeverity,
  IncidentType
} from '@/types';

export type { ApprovalPriority, DeliveryOutcome, DriverStatus, IncidentSeverity, IncidentType };

export enum RiskLevel {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
  CRITICAL = 'CRITICAL'
}

// =============================================
// INTERFACES DE ESTATÍSTICAS
// =============================================

export interface DriverStats {
  totalDeliveries: number;
  completedDeliveries: number;
  failedDeliveries: number;
  cancelledDeliveries: number;
  successRate: number;
  failureRate: number;
  incidentCount: number;
  avgDelayMinutes: number;
  lastDeliveryAt?: Date;
}

// =============================================
// INTERFACES DE ANÁLISE DE RISCO
// =============================================

export interface RiskFactor {
  factor: string;
  score: number;
  weight: number;
  description: string;
}

export interface RiskAnalysis {
  score: number;
  level: RiskLevel;
  factors: RiskFactor[];
  reasons: string[];
}

export interface DriverEvaluationResult {
  approved: boolean;
  requiresManualApproval: boolean;
  autoBlocked: boolean;
  riskAnalysis: RiskAnalysis;
  recommendation: string;
  actionRequired?: string;
}

// =============================================
// INTERFACES DE AVALIAÇÃO
// =============================================

export interface DriverEvaluation {
  id: string;
  driverId: string;
  orderId?: string;
  triggeredBy: string;
  approved: boolean;
  requiresManual: boolean;
  autoBlocked: boolean;
  riskScore: number;
  riskLevel: RiskLevel;
  riskFactors: RiskFactor[];
  riskReasons: string[];
  totalDeliveries: number;
  completedDeliveries: number;
  failureRate: number;
  incidentCount: number;
  recommendation?: string;
  actionRequired?: string;
  evaluatedAt: Date;
  createdAt: Date;
}

export interface CreateEvaluationInput {
  driverId: string;
  orderId?: string;
  triggeredBy?: string;
  approved: boolean;
  requiresManual?: boolean;
  autoBlocked?: boolean;
  riskScore: number;
  riskLevel: RiskLevel;
  riskFactors: RiskFactor[];
  riskReasons?: string[];
  totalDeliveries?: number;
  completedDeliveries?: number;
  failureRate?: number;
  incidentCount?: number;
  recommendation?: string;
  actionRequired?: string;
}

// =============================================
// INTERFACES DE APROVAÇÃO
// =============================================

export interface ApprovalRequest {
  driverId: string;
  orderId: string;
  reason: string;
  priority: ApprovalPriority;
  requestedBy?: string;
  metadata?: Record<string, unknown>;
}

export interface ApprovalDecision {
  approvalId: string;
  decision: 'APPROVED' | 'REJECTED';
  decidedBy: string;
  notes?: string;
  actionTaken?: string;
}

// =============================================
// HELPERS
// =============================================

export const RISK_LEVEL_COLORS: Record<RiskLevel, string> = {
  [RiskLevel.LOW]: 'bg-green-100 text-green-800',
  [RiskLevel.MEDIUM]: 'bg-yellow-100 text-yellow-800',
  [RiskLevel.HIGH]: 'bg-orange-100 text-orange-800',
  [RiskLevel.CRITICAL]: 'bg-red-100 text-red-800'
};

export const RISK_LEVEL_LABELS: Record<RiskLevel, string> = {
  [RiskLevel.LOW]: 'Baixo',
  [RiskLevel.MEDIUM]: 'Médio',
  [RiskLevel.HIGH]: 'Alto',
  [RiskLevel.CRITICAL]: 'Crítico'
};

export const PRIORITY_COLORS: Record<ApprovalPriority, string> = {
  LOW: 'bg-slate-100 text-slate-800',
  MEDIUM: 'bg-blue-100 text-blue-800',
  HIGH: 'bg-yellow-100 text-yellow-800',
  URGENT: 'bg-orange-100 text-orange-800',
  CRITICAL: 'bg-red-100 text-red-800'
};

export const OUTCOME_LABELS: Record<DeliveryOutcome, string> = {
  SUCCESS: 'Sucesso',
  FAILED: 'Falhou',
  DAMAGED: 'Danificado',
  STOLEN: 'Roubado',
  LATE: 'Atrasado',
  WRONG_ADDRESS: 'Endereço Errado',
  CUSTOMER_UNAVAILABLE: 'Cliente Indisponível'
};

export const OUTCOME_COLORS: Record<DeliveryOutcome, string> = {
  SUCCESS: 'bg-green-100 text-green-800',
  FAILED: 'bg-red-100 text-red-800',
  DAMAGED: 'bg-orange-100 text-orange-800',
  STOLEN: 'bg-red-100 text-red-800',
  LATE: 'bg-yellow-100 text-yellow-800',
  WRONG_ADDRESS: 'bg-orange-100 text-orange-800',
  CUSTOMER_UNAVAILABLE: 'bg-yellow-100 text-yellow-800'
};
