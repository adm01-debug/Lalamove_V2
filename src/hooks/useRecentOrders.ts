import { useMemo } from 'react';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { Order } from '@/types';
import {
  fetchOrders,
  fetchOrderById,
  fetchAllOrders,
  fetchOrderStats,
  type OrderStatusFilter,
  type OrdersResult,
  type OrderStats,
} from '@/services/orders';

export { fetchOrders, fetchOrderById, fetchAllOrders, fetchOrderStats };
export type { OrderStatusFilter, OrdersResult, OrderStats };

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
