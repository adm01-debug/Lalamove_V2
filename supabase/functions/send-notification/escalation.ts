/**
 * Quem pode pedir escalacao ao `send-notification`.
 *
 * A escalacao fura a deduplicacao: reconta o alerta e volta a avisar os
 * destinatarios. O `verify_jwt` desta edge aceita sessao comum, entao a flag
 * `is_escalation` chegava de qualquer usuario autenticado (QA-109 / PR #519).
 * So o chamador de servico (cron, edge com service_role ou webhook) liga a
 * escalacao.
 */

/** `true` quando o token do header e de `service_role`. O gateway ja validou o JWT. */
export function isServiceRoleCaller(req: Request): boolean {
  try {
    const token = (req.headers.get("authorization") ?? "").replace(
      /^Bearer\s+/i,
      "",
    );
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
