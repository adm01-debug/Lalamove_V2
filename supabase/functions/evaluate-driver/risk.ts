/**
 * Score de risco do motorista — regra documentada em README.md
 * ("Sistema de Avaliação de Motorista") e docs/agentes/regras-dominio.md.
 *
 * O score e a SOMA PONDERADA de seis sub-scores normalizados (0..10) com
 * pesos fixos. O peso nao depende de quantos fatores dispararam: antes o
 * total era dividido pelo numero de fatores, entao um motorista com mais
 * problemas podia terminar com score MENOR que um com um problema so.
 */

export interface RiskWeights {
  failure: number;
  incidents: number;
  delays: number;
  rating: number;
  recency: number;
  volume: number;
}

/** Pesos do documento (README: 25 / 20 / 15 / 15 / 15 / 10). */
export const RISK_WEIGHTS: RiskWeights = {
  failure: 0.25,
  incidents: 0.2,
  delays: 0.15,
  rating: 0.15,
  recency: 0.15,
  volume: 0.1,
};

/** Faixas do documento: LOW < 2,5 <= MEDIUM < 5 <= HIGH < 7,5 <= CRITICAL. */
export const RISK_THRESHOLDS = { medium: 2.5, high: 5, critical: 7.5 } as const;

/** Dias sem entrega concluida a partir dos quais a recencia pesa o maximo. */
export const RECENCY_MAX_DAYS = 180;

export interface RiskFactor {
  factor: string;
  score: number;
  weight: number;
  description: string;
}

export interface RiskAnalysis {
  score: number;
  level: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  factors: RiskFactor[];
  reasons: string[];
}

export interface RiskStats {
  totalDeliveries: number;
  completedDeliveries: number;
  failedDeliveries: number;
  cancelledDeliveries: number;
  failureRate: number;
  avgDelayMinutes: number;
}

export interface RiskInput {
  stats: RiskStats;
  incidentCount: number;
  hasCriticalIncidents: boolean;
  rating: number;
  /** Data da ultima entrega concluida; `null` quando nao ha nenhuma. */
  lastDeliveryAt?: Date | null;
  now?: Date;
}

function clampScore(valor: number): number {
  return Math.max(0, Math.min(10, valor));
}

/** Sub-score da taxa de falha: 0 ate 5%, 10/10 a partir de 25%. */
export function failureSubScore(failureRate: number): number {
  return clampScore(((failureRate - 5) / 20) * 10);
}

/** Sub-score de incidentes: linear ate 10 com 6 incidentes ou qualquer critico. */
export function incidentSubScore(incidentCount: number, hasCritical: boolean): number {
  if (hasCritical) return 10;
  return clampScore((incidentCount / 6) * 10);
}

/** Sub-score de atraso: linear ate 10 com 60 minutos de media. */
export function delaySubScore(avgDelayMinutes: number): number {
  return clampScore((avgDelayMinutes / 60) * 10);
}

/** Sub-score de avaliacao: 10 - (nota x 2); nota 5 ou mais zera o risco. */
export function ratingSubScore(rating: number): number {
  return clampScore(10 - rating * 2);
}

/** Sub-score de recencia: quanto mais tempo sem entregar, maior. */
export function recencySubScore(lastDeliveryAt: Date | null | undefined, now: Date): number {
  if (!lastDeliveryAt) return 10;
  const dias = (now.getTime() - lastDeliveryAt.getTime()) / 86400000;
  if (Number.isNaN(dias)) return 10;
  // Curva quadrática: 90 dias pesam 2,5 — só a inatividade longa pesa caro.
  const proporcao = Math.max(0, dias) / RECENCY_MAX_DAYS;
  return clampScore(10 * proporcao * proporcao);
}

/** Sub-score de volume: 10 com zero entregas, zero a partir de 50. */
export function volumeSubScore(totalDeliveries: number): number {
  if (totalDeliveries <= 0) return 10;
  return clampScore(10 * (1 - totalDeliveries / 50));
}

export function riskLevel(score: number): RiskAnalysis['level'] {
  if (score >= RISK_THRESHOLDS.critical) return 'CRITICAL';
  if (score >= RISK_THRESHOLDS.high) return 'HIGH';
  if (score >= RISK_THRESHOLDS.medium) return 'MEDIUM';
  return 'LOW';
}

export function calculateRisk({
  stats,
  incidentCount,
  hasCriticalIncidents,
  rating,
  lastDeliveryAt,
  now = new Date(),
}: RiskInput): RiskAnalysis {
  const factors: RiskFactor[] = [];
  let total = 0;

  const adicionar = (factor: string, score: number, weight: number, description: string) => {
    if (score <= 0) return;
    factors.push({ factor, score: Math.round(score * 10) / 10, weight, description });
    total += score * weight;
  };

  adicionar(
    'HIGH_FAILURE_RATE',
    failureSubScore(stats.failureRate),
    RISK_WEIGHTS.failure,
    `Taxa de falha: ${stats.failureRate.toFixed(1)}%`,
  );
  adicionar(
    hasCriticalIncidents ? 'CRITICAL_INCIDENTS' : 'RECENT_INCIDENTS',
    incidentSubScore(incidentCount, hasCriticalIncidents),
    RISK_WEIGHTS.incidents,
    hasCriticalIncidents
      ? 'Histórico de incidentes críticos'
      : `${incidentCount} incidente(s) em aberto`,
  );
  adicionar(
    'DELAYS',
    delaySubScore(stats.avgDelayMinutes),
    RISK_WEIGHTS.delays,
    `Média de ${stats.avgDelayMinutes.toFixed(0)} min de atraso`,
  );
  adicionar(
    'LOW_RATING',
    ratingSubScore(rating),
    RISK_WEIGHTS.rating,
    `Avaliação: ${rating.toFixed(1)}`,
  );

  const diasSemEntrega = lastDeliveryAt
    ? Math.floor((now.getTime() - lastDeliveryAt.getTime()) / 86400000)
    : null;
  adicionar(
    'STALE_DRIVER',
    recencySubScore(lastDeliveryAt, now),
    RISK_WEIGHTS.recency,
    diasSemEntrega === null
      ? 'Nenhuma entrega concluída registrada'
      : `Última entrega há ${diasSemEntrega} dia(s)`,
  );

  adicionar(
    stats.totalDeliveries === 0 ? 'FIRST_DELIVERY' : 'LOW_DELIVERIES',
    volumeSubScore(stats.totalDeliveries),
    RISK_WEIGHTS.volume,
    stats.totalDeliveries === 0
      ? 'Primeira entrega com este motorista'
      : `${stats.totalDeliveries} entregas registradas`,
  );

  const score = Math.round(clampScore(total) * 10) / 10;
  const level = riskLevel(score);

  const reasons: string[] = [];
  if (level === 'CRITICAL') reasons.push('BLOQUEIO RECOMENDADO: Risco crítico identificado');
  else if (level === 'HIGH') reasons.push('APROVAÇÃO MANUAL OBRIGATÓRIA: Alto risco');
  else if (level === 'MEDIUM') reasons.push('ATENÇÃO: Monitoramento recomendado');
  factors.forEach((f) => reasons.push(f.description));

  return { score, level, factors, reasons };
}
