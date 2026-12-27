import { logger } from '@/utils/logger';
import { supabase } from '@/integrations/supabase/client';
import type { Order, OrderStatus, VehicleType } from '@/types';
import { buildOrdersFilter } from '@/lib/orderSearch';
import { TELEFONE_INDISPONIVEL } from '@/lib/telefoneRestrito';

export type OrderStatusFilter = OrderStatus | 'ALL';

const PEDIDOS_PAGE_SIZE = 20;

export interface OrdersResult {
  orders: Order[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

// Coluna a coluna: a tabela nao entrega telefone a quem esta logado, e `*` pediria
// tambem esses campos e derrubaria a lista inteira. Telefone vem das visoes, que
// decidem pelo papel. As visoes nao servem para o resto: nao trazem comprovante
// nem Guardian (`requires_pod`, `pod_received`, `supplier_contact`...).
const ORDERS_COLUNAS = `
  id, lalamove_id, internal_order_id, status, pickup_address, delivery_address,
  customer_name, scheduled_at, estimated_delivery, actual_delivery, driver_id,
  vehicle_type, total_cost, currency, tags, supplier_contact, auto_notify_supplier,
  stalled_threshold_minutes, requires_pod, pod_received, share_link, created_at, updated_at,
  drivers:drivers_safe_view (
    name,
    phone,
    lalamove_id
  )
`;

/** Ids por consulta: 100 uuids cabem com folga no limite de tamanho da URL. */
const TELEFONES_POR_LOTE = 100;

/**
 * Junta o telefone do cliente (inteiro ou mascarado, conforme o papel) aos pedidos.
 * Falha aqui nao derruba a lista: o pedido continua operavel e o campo avisa que o
 * telefone esta indisponivel, em vez de sumir.
 */
async function comTelefoneDoCliente(linhas: unknown[]): Promise<Record<string, unknown>[]> {
  const pedidos = linhas as Record<string, unknown>[];
  const ids = pedidos.map((pedido) => pedido.id as string);
  const lotes: string[][] = [];
  for (let i = 0; i < ids.length; i += TELEFONES_POR_LOTE) {
    lotes.push(ids.slice(i, i + TELEFONES_POR_LOTE));
  }

  const telefones = new Map<string, string>();
  await Promise.all(lotes.map(async (lote) => {
    const { data, error } = await supabase
      .from('orders_operator_view')
      .select('id, customer_phone')
      .in('id', lote);
    if (error) {
      logger.error('Error fetching customer phones:', error);
      lote.forEach((id) => telefones.set(id, TELEFONE_INDISPONIVEL));
      return;
    }
    data?.forEach((linha) => telefones.set(linha.id ?? '', linha.customer_phone ?? ''));
  }));
  return pedidos.map((pedido) => ({ ...pedido, customer_phone: telefones.get(pedido.id as string) }));
}

/** Guarda defensiva: o hook também é chamado de fora da página, e NaN/0/negativo gera intervalo inválido. */
function normalizarPagina(page: number): number {
  return Number.isFinite(page) ? Math.max(1, Math.trunc(page)) : 1;
}

export async function fetchOrders(
  page: number,
  status?: OrderStatusFilter,
  query?: string,
  pageSize: number = PEDIDOS_PAGE_SIZE,
): Promise<OrdersResult> {
  const safePage = normalizarPagina(page);
  const from = (safePage - 1) * pageSize;
  const to = from + pageSize - 1;

  let supabaseQuery = supabase
    .from('lalamove_orders')
    .select(ORDERS_COLUNAS, { count: 'exact' });

  if (status && status !== 'ALL') {
    supabaseQuery = supabaseQuery.eq('status', status);
  }

  const searchFilter = buildOrdersFilter(query ?? '');
  if (searchFilter) {
    supabaseQuery = supabaseQuery.or(searchFilter);
  }

  const { data, error, count } = await supabaseQuery
    .order('created_at', { ascending: false })
    .range(from, to);

  if (error) {
    logger.error('Error fetching orders:', error);
    throw error;
  }

  return buildResult(await comTelefoneDoCliente(data ?? []), count, safePage, pageSize);
}

function mapOrder(order: Record<string, unknown>): Order {
  const drivers = order.drivers as { name?: string; phone?: string; lalamove_id?: string | null } | null | undefined;
  const data = (v: unknown) => (v ? new Date(v as string) : undefined);
  return {
    id: order.id as string,
    lalamoveId: order.lalamove_id as string,
    internalOrderId: (order.internal_order_id as string) ?? undefined,
    status: order.status as Order['status'],
    pickupAddress: order.pickup_address as string,
    deliveryAddress: order.delivery_address as string,
    customerName: order.customer_name as string,
    customerPhone: (order.customer_phone as string) ?? '',
    scheduledAt: data(order.scheduled_at) ?? new Date(),
    estimatedDelivery: data(order.estimated_delivery),
    actualDelivery: data(order.actual_delivery),
    driverId: (order.driver_id as string) ?? undefined,
    driverLalamoveId: drivers?.lalamove_id ?? undefined,
    driverName: drivers?.name ?? undefined,
    driverPhone: drivers?.phone ?? undefined,
    vehicleType: order.vehicle_type as VehicleType,
    totalCost: Number(order.total_cost),
    currency: order.currency as string,
    tags: (order.tags as string[]) ?? [],
    supplierContact: (order.supplier_contact as string) ?? undefined,
    autoNotifySupplier: (order.auto_notify_supplier as boolean) ?? undefined,
    stalledThresholdMinutes: (order.stalled_threshold_minutes as number) ?? undefined,
    requiresPod: (order.requires_pod as boolean) ?? undefined,
    podReceived: (order.pod_received as boolean) ?? undefined,
    shareLink: (order.share_link as string) ?? undefined,
    createdAt: new Date(order.created_at as string),
    updatedAt: new Date(order.updated_at as string),
  };
}

function buildResult(
  data: Record<string, unknown>[],
  count: number | null,
  page: number,
  pageSize: number = PEDIDOS_PAGE_SIZE,
): OrdersResult {
  const totalCount = count ?? 0;
  const orders = data.map(mapOrder);

  return {
    orders,
    totalCount,
    page,
    pageSize,
    totalPages: Math.ceil(totalCount / pageSize),
  };
}

/** Busca um pedido pelo id do banco, fora da pagina carregada (para `?pedido=<id>`). */
export async function fetchOrderById(id: string): Promise<Order | null> {
  const { data, error } = await supabase
    .from('lalamove_orders')
    .select(ORDERS_COLUNAS)
    .eq('id', id)
    .maybeSingle();

  if (error) {
    logger.error('Error fetching order by id:', error);
    throw error;
  }
  if (!data) return null;
  const [pedido] = await comTelefoneDoCliente([data]);
  return mapOrder(pedido);
}

const EXPORT_PAGE_SIZE = 1000;

/**
 * Etapa 193: pedidos do filtro atual sem `.range()` de tela, para exportacao.
 * Pagina de 1000 em 1000 (limite padrao do PostgREST) ate o setimo lote, para
 * nao travar a aba num volume absurdo.
 */
export async function fetchAllOrders(status?: OrderStatusFilter, query?: string): Promise<Order[]> {
  const searchFilter = buildOrdersFilter(query ?? '');
  const todos: Order[] = [];
  for (let pagina = 0; pagina < 7; pagina++) {
    const from = pagina * EXPORT_PAGE_SIZE;
    let q = supabase
      .from('lalamove_orders')
      .select(ORDERS_COLUNAS);
    if (status && status !== 'ALL') q = q.eq('status', status);
    if (searchFilter) q = q.or(searchFilter);
    const { data, error } = await q
      .order('created_at', { ascending: false })
      .range(from, from + EXPORT_PAGE_SIZE - 1);
    if (error) {
      logger.error('Error fetching orders for export:', error);
      throw error;
    }
    const lote = (await comTelefoneDoCliente(data ?? [])).map(mapOrder);
    todos.push(...lote);
    if (lote.length < EXPORT_PAGE_SIZE) break;
  }
  return todos;
}

/**
 * Etapa 230: os cartoes de estatistica contavam dentro do array da pagina (20
 * itens), entao 'Total 500' aparecia ao lado de 'Concluidos 7' e os tres numeros
 * mudavam de virar a pagina. Aqui os quatro vem do banco, com `head: true`
 * (nao trafega linha nenhuma), respeitando os filtros de busca e status da tela.
 */
export interface OrderStats {
  total: number;
  inProgress: number;
  completed: number;
  cancelled: number;
}

async function countOrders(statuses?: OrderStatus[], query?: string): Promise<number> {
  let q = supabase.from('lalamove_orders').select('id', { count: 'exact', head: true });
  if (statuses && statuses.length > 0) q = q.in('status', statuses);
  const searchFilter = buildOrdersFilter(query ?? '');
  if (searchFilter) q = q.or(searchFilter);
  const { count, error } = await q;
  if (error) {
    logger.error('Error counting orders:', error);
    throw error;
  }
  return count ?? 0;
}

export async function fetchOrderStats(status?: OrderStatusFilter, query?: string): Promise<OrderStats> {
  const porStatus = status && status !== 'ALL' ? [status] : undefined;
  const [total, inProgress, completed, cancelled] = await Promise.all([
    countOrders(porStatus, query),
    countOrders(intersect(porStatus, ['ON_GOING', 'PICKED_UP', 'MATCHED']), query),
    countOrders(intersect(porStatus, ['COMPLETED']), query),
    countOrders(intersect(porStatus, ['CANCELLED', 'REJECTED', 'EXPIRED']), query),
  ]);
  return { total, inProgress, completed, cancelled };
}

function intersect(porStatus: OrderStatus[] | undefined, grupo: OrderStatus[]): OrderStatus[] | undefined {
  if (!porStatus) return grupo;
  return grupo.filter((s) => porStatus.includes(s));
}
