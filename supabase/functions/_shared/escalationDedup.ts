// Etapa 237: get_pending_escalations() faz JOIN em alert_configurations, que tem
// UNIQUE(alert_type, channel). Com mais de um canal configurado para o mesmo tipo,
// o mesmo alerta volta uma linha por configuracao; como send-notification ja envia
// para todos os canais do tipo, cada linha extra virava um disparo repetido.
// Mantem a PRIMEIRA ocorrencia de cada alert_id e a ordem do banco (Map#set
// sobrescreveria o valor, nao a posicao, e ficaria com a ultima linha).
export function dedupByAlertId<T extends { alert_id: string }>(rows: T[]): T[] {
  const vistos = new Set<string>();
  return rows.filter((r) => {
    if (vistos.has(r.alert_id)) return false;
    vistos.add(r.alert_id);
    return true;
  });
}
