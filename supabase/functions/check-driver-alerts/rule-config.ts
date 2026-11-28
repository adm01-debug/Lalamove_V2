/**
 * Etapa 033: `alert_configurations` tem chave única (alert_type, channel), então
 * um tipo de alerta tem uma linha por canal de envio. Só a linha de
 * `ALERT_RULE_CHANNEL` carrega a REGRA (ligado/desligado e limites); as outras
 * carregam destinatários e são lidas por send-notification.
 *
 * O motor antigo lia todas as linhas e deixava a última vencer
 * (`configs[c.alert_type] = c`), com ordem não garantida pelo Postgres — desligar
 * o alerta em Configurações podia não ter efeito. Aqui a regra é explícita.
 */
export const ALERT_RULE_CHANNEL = "in_app";

export interface AlertConfigRow {
  alert_type: string;
  channel?: string | null;
  is_enabled: boolean | null;
  config: Record<string, unknown> | null;
}

export interface AlertRule {
  is_enabled: boolean | null;
  config: Record<string, unknown>;
}

/**
 * Indexa as linhas por tipo de alerta, mantendo apenas o canal de regra.
 * Linhas de outro canal são descartadas antes do índice — nunca sobrescrevem a
 * regra, independentemente da ordem em que o banco devolveu.
 */
export function indexAlertRules(rows: AlertConfigRow[] | null | undefined): Record<string, AlertRule> {
  const regras: Record<string, AlertRule> = {};
  for (const row of rows ?? []) {
    if (row.channel !== ALERT_RULE_CHANNEL) continue;
    regras[row.alert_type] = {
      is_enabled: row.is_enabled,
      config: (row.config ?? {}) as Record<string, unknown>,
    };
  }
  return regras;
}

/** Regra do tipo com o padrao do motor (ativo) quando nao ha linha de regra. */
export function resolveAlertRule(
  regras: Record<string, AlertRule>,
  alertType: string,
): AlertRule {
  return regras[alertType] ?? { is_enabled: true, config: {} };
}

/** `is_enabled !== false`: so um desligamento explicito tira o alerta do ar. */
export function isAlertEnabled(regra: AlertRule): boolean {
  return regra.is_enabled !== false;
}
