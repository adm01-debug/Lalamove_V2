/**
 * Item 511 (UX-162): links canônicos da app usados fora dela (notificação,
 * WhatsApp, e-mail). O destino tem de abrir o item e não o painel.
 *
 * Contrato:
 *   pedido     -> /orders?pedido=<id>
 *   motorista  -> /live-map?motorista=<id>
 *   aprovação  -> /approvals?item=<id>
 *   alerta     -> /alerts?alerta=<id>
 *
 * `APP_URL` (secret da edge) sobrescreve o domínio; o padrão é o alias de
 * produção do Vercel documentado em `docs/agentes/deploy.md`.
 */
export const APP_URL_PADRAO = "https://lalamove-v2.vercel.app";

export function baseUrlDoApp(
  env: { get(key: string): string | undefined } = Deno.env,
): string {
  const bruto = (env.get("APP_URL") ?? "").trim();
  const escolhido = /^https?:\/\//i.test(bruto) ? bruto : APP_URL_PADRAO;
  return escolhido.replace(/\/+$/, "");
}

function idLimpo(id: unknown): string | null {
  if (typeof id !== "string" && typeof id !== "number") return null;
  const texto = String(id).trim();
  return texto ? encodeURIComponent(texto) : null;
}

export function linkCanonicoDoPedido(id: unknown, base = baseUrlDoApp()): string | null {
  const limpo = idLimpo(id);
  return limpo ? `${base}/orders?pedido=${limpo}` : null;
}

export function linkCanonicoDoMotorista(id: unknown, base = baseUrlDoApp()): string | null {
  const limpo = idLimpo(id);
  return limpo ? `${base}/live-map?motorista=${limpo}` : null;
}

export function linkCanonicoDoItem(id: unknown, base = baseUrlDoApp()): string | null {
  const limpo = idLimpo(id);
  return limpo ? `${base}/approvals?item=${limpo}` : null;
}

export function linkCanonicoDoAlerta(id: unknown, base = baseUrlDoApp()): string | null {
  const limpo = idLimpo(id);
  return limpo ? `${base}/alerts?alerta=${limpo}` : null;
}

/**
 * Escolhe o destino mais específico que a notificação conhece. Pedido vence
 * motorista (o alerta quase sempre tem os dois e o pedido é a tela da ação);
 * aprovação vence quando o chamador manda `item_id` explícito.
 */
export function linkCanonicoDaNotificacao(dados: {
  orderId?: unknown;
  driverId?: unknown;
  alertId?: unknown;
  itemId?: unknown;
  base?: string;
}): string | null {
  const base = dados.base ?? baseUrlDoApp();
  return linkCanonicoDoItem(dados.itemId, base) ??
    linkCanonicoDoPedido(dados.orderId, base) ??
    linkCanonicoDoMotorista(dados.driverId, base) ??
    linkCanonicoDoAlerta(dados.alertId, base);
}

/** Anexa o link ao corpo em texto quando o canal não tem campo próprio de ação. */
export function comLinkCanonico(mensagem: string, link: string | null): string {
  if (!link) return mensagem;
  if (mensagem.includes(link)) return mensagem;
  return `${mensagem}\n\n🔗 ${link}`;
}
