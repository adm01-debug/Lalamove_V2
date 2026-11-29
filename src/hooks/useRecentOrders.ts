import { logger } from '@/utils/logger';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Order, OrderStatus } from '@/types';
import { buildOrdersFilter } from '@/lib/orderSearch';

type OrderStatusFilter = OrderStatus | 'ALL';

const PAGE_SIZE = 20;

interface OrdersResult {
  orders: Order[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

interface OrderRow {
  id: string;
  lalamove_id: string;
  internal_order_id?: string | null;
  status: OrderStatus;
  pickup_address: string;
  delivery_address: string;
  customer_name: string;
  customer_phone?: string | null;
  scheduled_at?: string | null;
  estimated_delivery?: string | null;
  actual_delivery?: string | null;
  driver_id?: string | null;
  drivers?: { name?: string | null; phone?: string | null } | null;
  vehicle_type: Order['vehicleType'];
  total_cost: number | string;
  currency: string;
  tags?: string[] | null;
  share_link?: string | null;
  created_at: string;
  updated_at: string;
}

function toOrder(order: OrderRow): Order {
  return ({
    id: order.id,
    lalamoveId: order.lalamove_id,
    internalOrderId: order.internal_order_id ?? undefined,
    status: order.status,
    pickupAddress: order.pickup_address,
    deliveryAddress: order.delivery_address,
    customerName: order.customer_name,
    customerPhone: order.customer_phone ?? '',
    scheduledAt: order.scheduled_at ? new Date(order.scheduled_at) : new Date(),
    estimatedDelivery: order.estimated_delivery ? new Date(order.estimated_delivery) : undefined,
    actualDelivery: order.actual_delivery ? new Date(order.actual_delivery) : undefined,
    driverId: order.driver_id ?? undefined,
    driverName: order.drivers?.name ?? undefined,
    driverPhone: order.drivers?.phone ?? undefined,
    vehicleType: order.vehicle_type,
    totalCost: Number(order.total_cost),
    currency: order.currency,
    tags: order.tags ?? [],
    shareLink: order.share_link ?? undefined,
    createdAt: new Date(order.created_at),
    updatedAt: new Date(order.updated_at),
  });
}

async function fetchOrders(page: number, status?: OrderStatusFilter, query?: string): Promise<OrdersResult> {
  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  let supabaseQuery = supabase
    .from('lalamove_orders')
    .select(`
      *,
      drivers:driver_id (
        name,
        phone
      )
    `, { count: 'exact' });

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

  const totalCount = count ?? 0;
  const orders = (data || []).map(toOrder);

  return {
    orders,
    totalCount,
    page,
    pageSize: PAGE_SIZE,
    totalPages: Math.ceil(totalCount / PAGE_SIZE),
  };
}

const EXPORT_CHUNK = 1000;
/** Teto de linhas de uma exportacao: acima disso o arquivo nao abre no Excel. */
export const EXPORT_MAX_ROWS = 20000;

export interface OrdersExport {
  orders: Order[];
  /** true quando o filtro devolveu mais linhas que EXPORT_MAX_ROWS. */
  truncated: boolean;
}

/**
 * Le TODOS os pedidos que casam com o filtro, nao so a pagina atual.
 * Pagina de 1000 em 1000 (limite do PostgREST) e para em EXPORT_MAX_ROWS.
 */
export async function fetchOrdersForExport(
  status?: OrderStatusFilter,
  query?: string,
): Promise<OrdersExport> {
  const acumulado: Order[] = [];
  let truncated = false;
  for (let from = 0; from < EXPORT_MAX_ROWS; from += EXPORT_CHUNK) {
    let lote = supabase
      .from('lalamove_orders')
      .select(`*, drivers:driver_id ( name, phone )`)
      .order('created_at', { ascending: false })
      .range(from, from + EXPORT_CHUNK - 1);

    if (status && status !== 'ALL') lote = lote.eq('status', status);
    const searchFilter = buildOrdersFilter(query ?? '');
    if (searchFilter) lote = lote.or(searchFilter);

    const { data, error } = await lote;
    if (error) {
      logger.error('Error exporting orders:', error);
      throw error;
    }
    const linhas = (data || []).map(toOrder);
    acumulado.push(...linhas);
    if (linhas.length < EXPORT_CHUNK) return { orders: acumulado, truncated };
    if (acumulado.length >= EXPORT_MAX_ROWS) truncated = true;
  }
  return { orders: acumulado, truncated: acumulado.length >= EXPORT_MAX_ROWS };
}

export function useRecentOrders(page = 1, status?: OrderStatusFilter, query?: string) {
  return useQuery({
    queryKey: ['recent-orders', page, status, query],
    queryFn: () => fetchOrders(page, status, query),
    placeholderData: keepPreviousData,
    refetchInterval: 30000,
    refetchIntervalInBackground: false,
    staleTime: 10000,
  });
}
