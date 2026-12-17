import type { Order } from '@/types';

/**
 * A-FE-06: o envio em lote mandava para `order.supplierContact ||
 * order.customerPhone`, entao todo pedido sem contato de fornecedor enviava
 * "o motorista esta a caminho da coleta" para o TELEFONE DO CLIENTE — aviso
 * operacional interno chegando a quem compra.
 *
 * A mensagem e destinada ao fornecedor. Sem contato de fornecedor o pedido fica
 * de fora e o operador e avisado; o cliente nunca entra como substituto.
 */
export interface DestinatarioDoLote {
  phone: string;
  message: string;
  /** Rotulo do pedido nos avisos de erro. */
  rotulo: string;
}

export function textoDaColeta(order: Order): string {
  return `Olá! O motorista ${order.driverName || 'atribuído'} está a caminho para a coleta do pedido ${order.internalOrderId || order.lalamoveId}.`;
}

/** Só pedidos com telefone do fornecedor entram no lote. */
export function destinatariosDoLote(
  orders: Order[],
): { destinatarios: DestinatarioDoLote[]; semContato: number } {
  const destinatarios: DestinatarioDoLote[] = [];
  let semContato = 0;
  for (const order of orders) {
    const phone = order.supplierContact?.trim();
    if (!phone) {
      semContato += 1;
      continue;
    }
    destinatarios.push({
      phone,
      message: textoDaColeta(order),
      rotulo: order.internalOrderId || order.lalamoveId,
    });
  }
  return { destinatarios, semContato };
}
