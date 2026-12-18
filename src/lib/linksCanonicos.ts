/**
 * Item 511 (UX-162): contrato único dos deep-links canônicos usados dentro e
 * fora do app (notificações da edge `send-notification`).
 *
 *   pedido    -> /orders?pedido=<id>
 *   motorista -> /live-map?motorista=<id>
 *   item      -> /approvals?item=<id>
 *   alerta    -> /alerts?alerta=<id>
 */
const idCodificado = (id: string): string => encodeURIComponent(id.trim());

export function linkDoPedido(id: string): string {
  return `/orders?pedido=${idCodificado(id)}`;
}

export function linkDoMotorista(id: string): string {
  return `/live-map?motorista=${idCodificado(id)}`;
}

export function linkDoItem(id: string): string {
  return `/approvals?item=${idCodificado(id)}`;
}

export function linkDoAlerta(id: string): string {
  return `/alerts?alerta=${idCodificado(id)}`;
}
