// Cortes unicos da faixa de risco mostrada na UI (docs/agentes/regras-dominio.md).
// Espelho de supabase/functions/_shared/risk.ts: a edge roda em Deno e nao
// compartilha modulo com o front. `riskLevel.test.ts` dos dois lados trava os valores.
export type RiskLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export const RISK_MEDIUM_FROM = 2.5;
export const RISK_HIGH_FROM = 5;
export const RISK_CRITICAL_FROM = 7.5;

export function riskLevelFromScore(score: number): RiskLevel {
  if (score >= RISK_CRITICAL_FROM) return 'CRITICAL';
  if (score >= RISK_HIGH_FROM) return 'HIGH';
  if (score >= RISK_MEDIUM_FROM) return 'MEDIUM';
  return 'LOW';
}
