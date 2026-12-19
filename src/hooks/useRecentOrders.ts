import { useMemo } from 'react';
import { logger } from '@/utils/logger';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Order, OrderStatus, VehicleType } from '@/types';
import { buildOrdersFilter } from '@/lib/orderSearch';

type OrderStatusFilter = OrderStatus | 'ALL';

const PAGE_SIZE = 20;

/**
 * Item 255: a atualizacao imediata vem do realtime (`useOrdersRealtime`, em
 * useRealtimeSubscriptions). Este intervalo longo e so a rede de seguranca
 * para quando o canal estiver indisponivel.
 */
export const PEDIDOS_FALLBACK_MS = 5 * 60_000;
/** Tamanhos oferecidos no seletor da lista de pedidos. */
export const PAGE_SIZE_OPTIONS = [25, 50, 100] as const;
export type PageSize = typeof PAGE_SIZE | (typeof PAGE_SIZE_OPTIONS)[number];

/** `?size=abc/7` cai no padrao; valor fora da lista tambem. */
export function normalizarTamanho(valor: string | null | undefined): PageSize {
  if (valor === null || valor === undefined || valor === '') return PAGE_SIZE;
  const n = Number.parseInt(valor, 10);
  if (n === PAGE_SIZE || (PAGE_SIZE_OPTIONS as readonly number[]).includes(n)) return n as PageSize;
  return PAGE_SIZE;
}

interface OrdersResult {
  orders: Order[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

const ORDERS_COLUNAS = `
  *,
  drivers:driver_id (
    name,
    phone,
    lalamove_id
  )
`;

/** Guarda defensiva: o hook também é chamado de fora da página, e NaN/0/negativo gera intervalo inválido. */
function normalizarPagina(page: number): number {
  return Number.isFinite(page) ? Math.max(1, Math.trunc(page)) : 1;
}

export async function fetchOrders(
  page: number,
  status?: OrderStatusFilter,
  query?: string,
  pageSize: number = PAGE_SIZE,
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

  return buildResult(data, count, safePage, pageSize);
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
  data: unknown[] | null,
  count: number | null,
  page: number,
  pageSize: number = PAGE_SIZE,
): OrdersResult {
  const totalCount = count ?? 0;
  const orders = (data || []).map((order) => mapOrder(order as Record<string, unknown>));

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
  return data ? mapOrder(data as Record<string, unknown>) : null;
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
      .select(`*, drivers:driver_id (name, phone, lalamove_id)`);
    if (status && status !== 'ALL') q = q.eq('status', status);
    if (searchFilter) q = q.or(searchFilter);
    const { data, error } = await q
      .order('created_at', { ascending: false })
      .range(from, from + EXPORT_PAGE_SIZE - 1);
    if (error) {
      logger.error('Error fetching orders for export:', error);
      throw error;
    }
    const lote = (data || []).map((order) => mapOrder(order as Record<string, unknown>));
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

export function useOrderStats(status?: OrderStatusFilter, query?: string) {
  return useQuery({
    queryKey: ['order-stats', status, query],
    queryFn: () => fetchOrderStats(status, query),
    placeholderData: keepPreviousData,
    refetchInterval: PEDIDOS_FALLBACK_MS,
    refetchIntervalInBackground: false,
    staleTime: 10000,
  });
}

/**
 * UX-147: a busca global e o link `?pedido=<id>` precisam abrir o detalhe mesmo
 * quando o pedido nao esta na pagina carregada (filtro, status ou pagina 7).
 * A chave fica sob `['recent-orders']`, entao o `handleRefresh` da tela ja a
 * revalida junto com a lista.
 */
export function useOrderById(id: string | null) {
  return useQuery({
    queryKey: ['recent-orders', 'detail', id],
    queryFn: () => fetchOrderById(id as string),
    enabled: Boolean(id),
    staleTime: 30000,
  });
}

export interface PedidoPorIdResultado {
  pedido: Order | null;
  /** true enquanto a consulta por id nao terminou (a tela mostra o esqueleto). */
  buscando: boolean;
  /** true quando a consulta terminou e o id nao existe mais no banco. */
  naoEncontrado: boolean;
}

/**
 * Abre o detalhe de um pedido a partir do id na URL. Se o pedido ja esta na
 * lista carregada usa o objeto da lista (sem consulta extra); senao busca no
 * banco pelo id (UX-147).
 */
export function usePedidoPorId(
  id: string | null,
  lista: Order[] | undefined,
): PedidoPorIdResultado {
  const naLista = useMemo(
    () => (id && lista ? lista.find((o) => o.id === id) ?? null : null),
    [id, lista],
  );
  const precisaBuscar = Boolean(id) && !naLista;
  const { data: doBanco } = useOrderById(precisaBuscar ? id : null);

  if (!id) return { pedido: null, buscando: false, naoEncontrado: false };
  if (naLista) return { pedido: naLista, buscando: false, naoEncontrado: false };
  if (doBanco === undefined) return { pedido: null, buscando: true, naoEncontrado: false };
  return doBanco
    ? { pedido: doBanco, buscando: false, naoEncontrado: false }
    : { pedido: null, buscando: false, naoEncontrado: true };
}

export function useRecentOrders(
  page = 1,
  status?: OrderStatusFilter,
  query?: string,
  pageSize: number = PAGE_SIZE,
) {
  return useQuery({
    queryKey: ['recent-orders', page, status, query, pageSize],
    queryFn: () => fetchOrders(page, status, query, pageSize),
    placeholderData: keepPreviousData,
    refetchInterval: PEDIDOS_FALLBACK_MS,
    refetchIntervalInBackground: false,
    staleTime: 10000,
  });
}
