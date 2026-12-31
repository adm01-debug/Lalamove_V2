/**
 * Item F-9: decide se a avaliacao vira fila de aprovacao manual e se dispara
 * alerta. Estava inline em `index.ts` com a guarda `requiresManualApproval &&
 * orderId`, e a reavaliacao disparada por incidente chega sem pedido — o
 * incidente grave subia o risco e a revisao nunca era criada.
 */
export interface AvaliacaoParaFila {
  autoBlocked: boolean;
  requiresManualApproval: boolean;
  riskLevel: string;
  riskScore: number;
}

export type DestinoDaAvaliacao = "BLOQUEIO" | "FILA_MANUAL" | "NADA";

export function destinoDaAvaliacao(r: AvaliacaoParaFila): DestinoDaAvaliacao {
  if (r.autoBlocked) return "BLOQUEIO";
  // Sem a condicao de `orderId`: revisao por motorista e legitima (incidente,
  // score, blacklist) e `order_id` aceita NULL desde a migration 20270109120000.
  if (r.requiresManualApproval) return "FILA_MANUAL";
  return "NADA";
}

/** Prioridade na fila: CRITICAL > HIGH > MEDIUM. Nunca devolve LOW — a fila de aprovacao nao usa. */
export function prioridadeDaFila(riskLevel: string): "CRITICAL" | "HIGH" | "MEDIUM" {
  if (riskLevel === "CRITICAL") return "CRITICAL";
  if (riskLevel === "HIGH") return "HIGH";
  return "MEDIUM";
}

export type ResultadoDaFila = "CRIADA" | "JA_PENDENTE" | "FALHOU";

/** 23505 e a pendencia que ja existia para o mesmo motorista e pedido: nao e falha nem alerta novo. */
export function resultadoDaFila(error: { code?: string } | null): ResultadoDaFila {
  if (!error) return "CRIADA";
  return error.code === "23505" ? "JA_PENDENTE" : "FALHOU";
}
