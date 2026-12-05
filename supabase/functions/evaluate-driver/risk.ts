// Calculo unico do score de risco do motorista (etapa 091).
//
// Antes o score era `soma(score x multiplicador) / numero de fatores disparados`:
// quem tinha UM fator de peso baixo podia sair com score maior que quem tinha o
// mesmo fator + outros, porque o divisor variava. Agora cada fator vira um
// sub-score 0-10 e o final e a soma ponderada por percentual FIXO (documentado em
// README.md > Calculo do Score de Risco). O divisor e constante: mais risco,
// score maior, sempre.
//
// A recencia (15%) usa a data do pedido mais recente em `lalamove_orders`.
// Nao existe coluna de "ultima entrega concluida" em `drivers`, e a edge so
// escrevia `last_active_at` (que e a data da ultima AVALIACAO, nao da entrega).
// Sem pedido nenhum a recencia vale 0 de risco â€” o motorista novo ja e coberto
// pelo fator de volume.

import { riskLevelFromScore, type RiskLevel } from "../_shared/risk.ts";

export interface DriverStatsLike {
  totalDeliveries: number;
  completedDeliveries: number;
  failedDeliveries: number;
  cancelledDeliveries: number;
  successRate: number;
  failureRate: number;
  incidentCount: number;
  avgDelayMinutes: number;
}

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

/** Pesos percentuais do documento. A soma tem de dar 1. */
export const RISK_WEIGHTS = {
  FAILURE: 0.25,
  INCIDENTS: 0.2,
  DELAY: 0.15,
  RATING: 0.15,
  RECENCY: 0.15,
  VOLUME: 0.1,
} as const;

export const RECENCY_WARN_DAYS = 30;
export const RECENCY_BAD_DAYS = 60;

const DIA_MS = 86_400_000;

/** Sub-score de recencia: 0 ate 30 dias, cresce linear ate 10 aos 60 dias. */
export function recencySubScore(lastOrderAt: string | null | undefined, agora: Date): number {
  if (!lastOrderAt) return 0;
  const ms = agora.getTime() - new Date(lastOrderAt).getTime();
  if (!Number.isFinite(ms)) return 0;
  const dias = ms / DIA_MS;
  if (dias <= RECENCY_WARN_DAYS) return 0;
  const faixa = Math.min(1, (dias - RECENCY_WARN_DAYS) / (RECENCY_BAD_DAYS - RECENCY_WARN_DAYS));
  return Math.round(faixa * 100) / 10;
}

export function failureSubScore(stats: DriverStatsLike): number {
  if (stats.failureRate > 20) return 8;
  if (stats.failureRate > 15) return 6;
  if (stats.failureRate > 10) return 3;
  return 0;
}

export function incidentsSubScore(incidentCount: number, hasCritical: boolean): number {
  // Sem incidente aberto nao existe incidente critico: o hasCritical vem de um
  // some() sobre a mesma lista, e chamador que passe 	rue com zero contagem
  // criava risco do nada.
  if (incidentCount <= 0) return 0;
  if (hasCritical) return 9;
  if (incidentCount > 5) return 6;
  if (incidentCount > 2) return 3;
  return 0;
}

export function delaySubScore(avgDelayMinutes: number): number {
  if (avgDelayMinutes > 30) return 4;
  if (avgDelayMinutes > 15) return 2;
  return 0;
}

export function ratingSubScore(rating: number): number {
  if (rating < 3) return 5;
  if (rating < 4) return 2.5;
  return 0;
}

export function volumeSubScore(totalDeliveries: number): number {
  if (totalDeliveries === 0) return 5;
  if (totalDeliveries < 10) return 3;
  if (totalDeliveries < 30) return 1.5;
  return 0;
}

export function calculateRiskAnalysis(
  stats: DriverStatsLike,
  incidentCount: number,
  hasCriticalIncidents: boolean,
  driverRating: number,
  lastOrderAt: string | null | undefined,
  agora: Date = new Date(),
): RiskAnalysis {
  const factors: RiskFactor[] = [];
  const descricoes: string[] = [];

  const push = (fator: string, sub: number, peso: number, description: string) => {
    if (sub <= 0) return;
    factors.push({ factor: fator, score: sub, weight: peso, description });
    descricoes.push(description);
  };

  const subFalha = failureSubScore(stats);
  push(
    'HIGH_FAILURE_RATE',
    subFalha,
    RISK_WEIGHTS.FAILURE,
    stats.failureRate > 20
      ? `Taxa de falha muito alta: ${stats.failureRate.toFixed(1)}%`
      : stats.failureRate > 15
        ? `Taxa de falha alta: ${stats.failureRate.toFixed(1)}%`
        : `Taxa de falha preocupante: ${stats.failureRate.toFixed(1)}%`,
  );

  const subIncidentes = incidentsSubScore(incidentCount, hasCriticalIncidents);
  push(
    hasCriticalIncidents ? 'CRITICAL_INCIDENTS' : 'RECENT_INCIDENTS',
    subIncidentes,
    RISK_WEIGHTS.INCIDENTS,
    hasCriticalIncidents
      ? 'HistÃ³rico de incidentes crÃ­ticos'
      : incidentCount > 5
        ? `${incidentCount} incidentes registrados`
        : `${incidentCount} incidentes no histÃ³rico`,
  );

  const subAtraso = delaySubScore(stats.avgDelayMinutes);
  push(
    'DELAYS',
    subAtraso,
    RISK_WEIGHTS.DELAY,
    stats.avgDelayMinutes > 30
      ? `MÃ©dia de ${stats.avgDelayMinutes.toFixed(0)} minutos de atraso`
      : 'HistÃ³rico de atrasos frequentes',
  );

  const subNota = ratingSubScore(driverRating);
  push(
    'LOW_RATING',
    subNota,
    RISK_WEIGHTS.RATING,
    driverRating < 3
      ? `AvaliaÃ§Ã£o muito baixa: ${driverRating.toFixed(1)}`
      : `AvaliaÃ§Ã£o abaixo da mÃ©dia: ${driverRating.toFixed(1)}`,
  );

  const subRecencia = recencySubScore(lastOrderAt, agora);
  if (subRecencia > 0 && lastOrderAt) {
    const dias = Math.floor((agora.getTime() - new Date(lastOrderAt).getTime()) / DIA_MS);
    push('RECENCY', subRecencia, RISK_WEIGHTS.RECENCY, `Sem entrega hÃ¡ ${dias} dias`);
  }

  const subVolume = volumeSubScore(stats.totalDeliveries);
  push(
    stats.totalDeliveries === 0 ? 'FIRST_DELIVERY' : 'LOW_DELIVERIES',
    subVolume,
    RISK_WEIGHTS.VOLUME,
    stats.totalDeliveries === 0
      ? 'Primeira entrega com este motorista'
      : stats.totalDeliveries < 10
        ? `Apenas ${stats.totalDeliveries} entregas registradas`
        : 'Motorista com experiÃªncia limitada',
  );

  // Soma ponderada com divisor constante: o peso nao muda com quantos fatores
  // dispararam. O resultado fica sempre em 0-10, que e o CHECK de drivers.risk_score.
  const bruto =
    subFalha * RISK_WEIGHTS.FAILURE +
    subIncidentes * RISK_WEIGHTS.INCIDENTS +
    subAtraso * RISK_WEIGHTS.DELAY +
    subNota * RISK_WEIGHTS.RATING +
    subRecencia * RISK_WEIGHTS.RECENCY +
    subVolume * RISK_WEIGHTS.VOLUME;
  const score = Math.round(Math.max(0, Math.min(10, bruto)) * 10) / 10;
  const level = riskLevelFromScore(score);

  const reasons: string[] = [];
  if (level === 'CRITICAL') reasons.push('BLOQUEIO RECOMENDADO: Risco crÃ­tico identificado');
  else if (level === 'HIGH') reasons.push('APROVAÃ‡ÃƒO MANUAL OBRIGATÃ“RIA: Alto risco');
  else if (level === 'MEDIUM') reasons.push('ATENÃ‡ÃƒO: Monitoramento recomendado');
  reasons.push(...descricoes);

  return { score, level, factors, reasons };
}