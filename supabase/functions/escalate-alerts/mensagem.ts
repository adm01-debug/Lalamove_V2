/**
 * Item 888 (J-02): texto e corpo do alerta escalonado. Fica fora do `serve`
 * porque o que o operador le e o que decide se ele reconhece o alerta - e ate
 * aqui nao havia teste nenhum sobre isso.
 */
export interface AlertaPendente {
  alert_id: string;
  alert_type: string;
  severity: "INFO" | "WARNING" | "CRITICAL";
  title: string;
  message: string;
  order_id: string | null;
  driver_id: string | null;
  created_at: string;
  escalation_after_seconds: number;
}

export const PREFIXO_ESCALONADO = "[ESCALONADO]";

export function tituloEscalonado(titulo: string): string {
  const limpo = (titulo ?? "").trim();
  // Dedup roda por alert_id, mas um alerta reentregue nao pode empilhar prefixo.
  if (!limpo) return PREFIXO_ESCALONADO;
  if (limpo.startsWith(PREFIXO_ESCALONADO)) return limpo;
  return `${PREFIXO_ESCALONADO} ${limpo}`;
}

export function corpoEscalonado(alerta: AlertaPendente): string {
  const seg = Number(alerta.escalation_after_seconds) || 0;
  const prazo = seg >= 3600 && seg % 3600 === 0
    ? `${seg / 3600}h`
    : seg >= 60 && seg % 60 === 0
    ? `${seg / 60}min`
    : `${seg}s`;
  return `${alerta.message ?? ""}\n\n⏫ Este alerta não foi reconhecido dentro do prazo de ${prazo} e foi escalonado automaticamente.`;
}

export function payloadEscalonado(alerta: AlertaPendente): Record<string, unknown> {
  return {
    alert_id: alerta.alert_id,
    type: alerta.alert_type,
    severity: alerta.severity,
    title: tituloEscalonado(alerta.title),
    message: corpoEscalonado(alerta),
    order_id: alerta.order_id,
    driver_id: alerta.driver_id,
    is_escalation: true,
  };
}
