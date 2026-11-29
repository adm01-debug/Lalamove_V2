import type { Order } from '@/types';

/**
 * Achata o pedido para uma linha de planilha. Colunas em PT-BR porque quem abre
 * o arquivo é a operação, não o código.
 */
export function orderToExportRow(order: Order): Record<string, string | number> {
  const quando = (d?: Date) => (d ? d.toLocaleString('pt-BR') : '');
  return {
    'ID Lalamove': order.lalamoveId,
    'ID interno': order.internalOrderId ?? '',
    'Status': order.status,
    'Cliente': order.customerName,
    'Telefone do cliente': order.customerPhone,
    'Coleta': order.pickupAddress,
    'Entrega': order.deliveryAddress,
    'Agendado para': quando(order.scheduledAt),
    'Entrega prevista': quando(order.estimatedDelivery),
    'Entregue em': quando(order.actualDelivery),
    'Motorista': order.driverName ?? '',
    'Telefone do motorista': order.driverPhone ?? '',
    'Veículo': order.vehicleType,
    'Valor': order.totalCost,
    'Moeda': order.currency,
    'Criado em': quando(order.createdAt),
    'Atualizado em': quando(order.updatedAt),
  };
}

export function ordersToExportRows(orders: Order[]): Record<string, string | number>[] {
  return orders.map(orderToExportRow);
}

/** Nome do arquivo, com a data de hoje e o filtro aplicado. */
export function exportFileName(now: Date, status?: string, query?: string): string {
  const data = now.toISOString().slice(0, 10);
  const partes = ['pedidos', data];
  if (status && status !== 'ALL') partes.push(status.toLowerCase());
  const termo = query?.trim();
  if (termo) partes.push(termo.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 30));
  return partes.filter(Boolean).join('_');
}
