/**
 * Quem pode pedir escalacao ao `send-notification`.
 *
 * A escalacao fura a deduplicacao: reconta o alerta e volta a avisar os
 * destinatarios. O `verify_jwt` desta edge aceita sessao comum, entao a flag
 * `is_escalation` chegava de qualquer usuario autenticado (QA-109 / PR #519).
 * So o chamador de servico (cron, edge com service_role ou webhook) liga a
 * escalacao.
 */

import { isServiceKeyToken } from "../_shared/serviceKey.ts";

/** `true` quando o token do header e de `service_role`. O gateway ja validou o JWT. */
export function isServiceRoleCaller(req: Request): boolean {
  try {
    const token = (req.headers.get("authorization") ?? "").replace(
      /^Bearer\s+/i,
      "",
    );
    if (isServiceKeyToken(token)) return true;
    const payload = JSON.parse(
      atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")),
    );
    return payload.role === "service_role";
  } catch {
    return false;
  }
}

/** Escalacao so vale quando foi pedida **e** o chamador e de servico. */
export function escalacaoAutorizada(pedido: unknown, req: Request): boolean {
  return pedido === true && isServiceRoleCaller(req);
}

/**
 * Item 16 da auditoria de 14/12: `skip_dedup` fura a mesma deduplicacao da
 * escalacao e continuava aceito de qualquer sessao autenticada (`verify_jwt`
 * desta edge e a sessao comum). Quem realmente precisa pular a dedup e o
 * chamador de servico — cron, edge com service_role, webhook. Usuario logado
 * pode repetir mensagem pelo caminho normal (alerta novo), nao por esta flag.
 */
export function skipDedupAutorizado(pedido: unknown, req: Request): boolean {
  return pedido === true && isServiceRoleCaller(req);
}
