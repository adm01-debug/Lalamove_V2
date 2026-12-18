import type { Order } from '@/types';

/**
 * UX-155: link real para o detalhe do pedido (`/orders?pedido=<id>`).
 *
 * A tela de Pedidos ja abre o detalhe a partir do `?pedido=` (UX-149), entao
 * um <Link> aqui permite Ctrl+clique/meio-clique abrir em outra aba, comparar
 * dois pedidos lado a lado e copiar o endereco.
 */
export function hrefDoPedido(order: Pick<Order, 'id'>): string {
  return `/orders?pedido=${encodeURIComponent(order.id)}`;
}
