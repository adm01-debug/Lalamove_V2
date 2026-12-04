// Fonte única da urgência da fila de aprovações (docs/agentes/regras-dominio.md,
// "Fila de aprovações"): < 5 min normal · 5–15 min atenção · 15–30 min urgente ·
// > 30 min crítico. Mexer num limiar aqui muda o contador de espera e o
// indicador de urgência ao mesmo tempo — é o que impede a mesma espera de
// aparecer com rótulos e cores diferentes em dois componentes da mesma tela.
export type UrgencyLevel = 'normal' | 'attention' | 'urgent' | 'critical';

export const URGENCY_THRESHOLDS = { attention: 5, urgent: 15, critical: 30 } as const;

export function getUrgencyLevel(totalMinutes: number): UrgencyLevel {
  if (totalMinutes < URGENCY_THRESHOLDS.attention) return 'normal';
  if (totalMinutes < URGENCY_THRESHOLDS.urgent) return 'attention';
  if (totalMinutes < URGENCY_THRESHOLDS.critical) return 'urgent';
  return 'critical';
}