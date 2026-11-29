/**
 * Soma do impacto das regras de risco ao score base.
 *
 * O valor configurado em /risk-rules e somado integralmente — e o que a tela
 * anuncia ("+N pontos") e o que a justificativa gravada no alerta afirma. O
 * score continua limitado a 10.
 */
export function applyRuleBonus(baseScore: number, ruleBonus: number): number {
  const finalScore = Math.min(10, baseScore + ruleBonus);
  return Math.round(finalScore * 10) / 10;
}
