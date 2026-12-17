/**
 * Item 888 (J-02): identidade de quem chamou a edge, para o ledger de
 * mensagens. Chamada interna (service_role) nao carrega `sub`: fica registrada
 * como `service_role`, igual ao resto das edges. Token presente mas ilegivel
 * vira `desconhecido` - nunca `service_role`, que mascararia um chamador real.
 */
export function callerId(req: Request): string {
  const bearer = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "").trim() ?? "";
  const parts = bearer.split(".");
  if (parts.length !== 3) return "service_role";
  try {
    const payload = JSON.parse(
      atob(parts[1].replace(/-/g, "+").replace(/_/g, "/")),
    ) as { sub?: unknown };
    return typeof payload.sub === "string" ? payload.sub : "service_role";
  } catch {
    return "desconhecido";
  }
}
