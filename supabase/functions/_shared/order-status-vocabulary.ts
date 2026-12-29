/**
 * Vocabulario unico de status do pedido (etapas 126 a 130).
 *
 * Recuperado das refs: o modulo existia em branch, nunca chegou a `main`, e por
 * isso dois consumidores ficaram com a lista antiga. O enum `order_status`
 * ganhou `QUOTED`, `ASSIGNING_DRIVER` e `DELIVERING`
 * (migration 20261122120000) e as edges passaram a gravar o status cru da
 * Lalamove em `lalamove_orders.status`. Cada consumidor tinha a sua propria
 * lista, escrita antes disso, e deixava os status novos de fora - o efeito
 * ia de aviso de motorista que nunca sai a negocio do CRM que volta para
 * "Novo". Aqui ficam as listas que valem para o sistema inteiro.
 */

/** Etapa em que o motorista ainda nao foi atribuido. */
export const STATUS_WAITING_DRIVER = ['PENDING', 'QUOTED', 'ASSIGNING_DRIVER'] as const;

/** Etapa de coleta: motorista atribuido, ainda indo buscar o pedido. */
export const STATUS_GOING_TO_PICKUP = ['MATCHED', 'ON_GOING'] as const;

/** Pedido ja coletado, em rota para o destino. */
export const STATUS_PICKED_UP = ['PICKED_UP', 'DELIVERING'] as const;

/** Pedido encerrado, sem ciclo de vida em andamento. */
export const STATUS_FINISHED = ['COMPLETED', 'CANCELLED', 'REJECTED', 'EXPIRED'] as const;

/** Encerrado, incluindo grafias fora do enum `order_status` que chegam como texto. */
export const STATUS_CLOSED_ANY_SPELLING = [
  ...STATUS_FINISHED,
  'CANCELED',
  'DELIVERED',
] as const;

/** Pedido com motorista trabalhando nele: da atribuicao ate a entrega. */
export const STATUS_IN_PROGRESS = [...STATUS_GOING_TO_PICKUP, ...STATUS_PICKED_UP] as const;

/** Pedido vivo: aceita alerta e rastreamento. */
export const STATUS_LIVE = [
  ...STATUS_WAITING_DRIVER,
  ...STATUS_GOING_TO_PICKUP,
  ...STATUS_PICKED_UP,
] as const;

/** Coleta ainda em andamento (gatilhos de aproximacao e chegada na coleta). */
export const GEO_PICKUP_STATUSES = [...STATUS_WAITING_DRIVER, ...STATUS_GOING_TO_PICKUP] as const;

/** Entrega em andamento (aproximacao e chegada no destino). */
export const GEO_DELIVERY_STATUSES = [...STATUS_PICKED_UP, ...STATUS_GOING_TO_PICKUP] as const;
