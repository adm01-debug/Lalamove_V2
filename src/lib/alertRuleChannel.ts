/**
 * alert_configurations tem UNIQUE(alert_type, channel), logo o mesmo alerta
 * pode ter varias linhas. So a linha deste canal guarda a regra (liga/desliga
 * e minutos); as demais guardam destinatarios dos seus canais de envio.
 * E o mesmo canal que src/hooks/useAlertSettings.ts grava.
 */
export const ALERT_RULE_CHANNEL = 'in_app';

export interface AlertRowForRule {
  alert_type: string;
  channel: string | null;
}

/**
 * Uma linha por alert_type, de forma deterministica: a do canal da regra vence
 * e, sem ela, a primeira em ordem de canal. Sem isso o consumidor ficava com a
 * ultima linha que o banco devolveu - ordem nao garantida - e a tela mostrava
 * um estado que o motor nao usava.
 */
export function pickAlertRuleRows<T extends AlertRowForRule>(rows: readonly T[]): T[] {
  const porTipo = new Map<string, T>();
  for (const row of rows) {
    const atual = porTipo.get(row.alert_type);
    if (!atual) {
      porTipo.set(row.alert_type, row);
      continue;
    }
    if (row.channel === ALERT_RULE_CHANNEL && atual.channel !== ALERT_RULE_CHANNEL) {
      porTipo.set(row.alert_type, row);
    }
  }
  return [...porTipo.values()];
}
