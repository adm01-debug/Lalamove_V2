import { useState, useCallback, useMemo, useEffect, useRef, lazy, Suspense } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { Card, CardContent } from '@/components/ui/card';
import { PullToRefresh } from '@/components/ui/pull-to-refresh';
import { DataRefreshIndicator } from '@/components/ui/data-refresh-indicator';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Search, Plus, Download, Upload, Package, CheckCircle2, XCircle,
  Truck, Sparkles, RefreshCw, AlertTriangle, ChevronLeft, ChevronRight, Loader2
} from 'lucide-react';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { toast } from 'sonner';
import { format } from 'date-fns';
import {
  useRecentOrders, useOrderStats, usePedidoPorId, PAGE_SIZE_OPTIONS, normalizarTamanho,
  type PageSize,
} from '@/hooks/useRecentOrders';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Order, OrderStatus } from '@/types';
import { cn } from '@/lib/utils';
import { EmptyState } from '@/components/ui/empty-state';
import { DialogSkeleton } from '@/components/orders/DialogSkeleton';
const OrderDetailModal = lazy(() =>
  import('@/components/orders/OrderDetailModal').then(m => ({ default: m.OrderDetailModal }))
);
const NewOrderDialog = lazy(() =>
  import('@/components/orders/NewOrderDialog').then(m => ({ default: m.NewOrderDialog }))
);
import { FetchOrderDialog } from '@/components/orders/FetchOrderDialog';
import { ImportCSVDialog } from '@/components/orders/ImportCSVDialog';
import { useQueryClient } from '@tanstack/react-query';
import { Input } from '@/components/ui/input';
import { usesUnsupportedOperator } from '@/lib/orderSearch';
import { OrderCard, statusConfig } from './orders/OrderCard';
import { qk } from '@/lib/queryKeys';
import { useHeaderActions, type HeaderAction } from '@/components/layout/header-actions-contexto';
import { useHighlightParam } from '@/hooks/useHighlightParam';
import { useOverlayParam } from '@/hooks/useOverlayParam';
import { useSearchParamsState } from '@/hooks/useSearchParamsState';
import { concluirTarefa, iniciarTarefa } from '@/services/navigationTelemetry';
import { TELEFONE_RESTRITO } from '@/lib/telefoneRestrito';

/** `?status=` fora da lista cai em ALL; `normalizarTamanho` ja cobre `size`. */
const OPCOES_STATUS = { replace: true, resetar: ['page'] } as const;

const STATUS_VALIDOS = [
  'PENDING', 'MATCHED', 'ON_GOING', 'PICKED_UP', 'COMPLETED',
  'CANCELLED', 'REJECTED', 'EXPIRED', 'QUOTED', 'ASSIGNING_DRIVER', 'DELIVERING',
] as const;

export function OrdersPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { highlightId, clearHighlight } = useHighlightParam();
  // UX-149: o detalhe aberto mora na URL (`?pedido=<id>`), entao F5 e link
  // compartilhado reabrem o mesmo pedido — inclusive um que nao esta na pagina.
  const [pedidoId, abrirPedido, fecharPedido] = useOverlayParam('pedido');
  // UX-148 / etapa 148: `?novo=1` e a fonte da verdade do wizard — atalho, botao,
  // FAB e link externo passam por `abrirNovoPedido` e so ele empilha historico.
  const [novoParam, setNovoParam] = useSearchParamsState<string>('novo', '');

  // UX-145: q/status/page/size passam pelo mesmo helper das outras telas.
  const q = searchParams.get('q') || '';
  const [statusFilter, setStatusFilterUrl] = useSearchParamsState<OrderStatus | 'ALL'>(
    'status',
    'ALL',
    STATUS_VALIDOS,
    OPCOES_STATUS,
  );
  // ?page=abc/0/-3 virava NaN/-20 no .range() e derrubava a tela inteira em "Erro ao Carregar".
  const parsedPage = Number.parseInt(searchParams.get('page') ?? '1', 10);
  const currentPage = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;
  const pageSize = normalizarTamanho(searchParams.get('size'));

  const [searchQuery, setSearchQuery] = useState(q);

  // UX-151: a busca global navega para `/orders?q=<termo>`; se a tela ja estava
  // montada (estavamos em Pedidos), o campo precisa receber o termo da URL.
  useEffect(() => {
    setSearchQuery((atual) => (atual === q ? atual : q));
  }, [q]);
  
  // Sync local search to URL with debounce
  useEffect(() => {
    const timer = setTimeout(() => {
      const newParams = new URLSearchParams(searchParams);
      if (searchQuery) {
        if (newParams.get('q') !== searchQuery) {
          newParams.set('q', searchQuery);
          newParams.set('page', '1');
          setSearchParams(newParams, { replace: true });
        }
      } else if (newParams.has('q')) {
        newParams.delete('q');
        newParams.set('page', '1');
        setSearchParams(newParams, { replace: true });
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [searchQuery, setSearchParams, searchParams]);

  const trocarStatus = useCallback((status: OrderStatus | 'ALL') => {
    // Etapa 153: filtro usa o helper unico (replace) para nao empilhar historico.
    setStatusFilterUrl(status);
  }, [setStatusFilterUrl]);

  const setCurrentPage = useCallback((updater: number | ((prev: number) => number)) => {
    const nextItem = typeof updater === 'function' ? updater(currentPage) : updater;
    const newParams = new URLSearchParams(searchParams);
    if (nextItem > 1) newParams.set('page', nextItem.toString());
    else newParams.delete('page');
    setSearchParams(newParams);
  }, [currentPage, searchParams, setSearchParams]);

  /** Trocar o tamanho da pagina invalida a posicao atual: volta para a 1a. */
  const setPageSize = useCallback((size: PageSize) => {
    const newParams = new URLSearchParams(searchParams);
    if (size !== 20) newParams.set('size', String(size));
    else newParams.delete('size');
    newParams.set('page', '1');
    setSearchParams(newParams);
  }, [searchParams, setSearchParams]);

  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [fetchDialogOpen, setFetchDialogOpen] = useState(false);
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  // Os dois dialogs sao `lazy()`: montar so na primeira abertura evita baixar o
  // chunk de quem so olhou a lista. Depois de aberto uma vez, o componente segue
  // montado (so o Dialog fica fechado) para a animacao de saida nao ser cortada.
  const [detailJaAberto, setDetailJaAberto] = useState(false);
  const [novoJaAberto, setNovoJaAberto] = useState(false);
  const pedidoAvisado = useRef<string | null>(null);
  const abrirDetalhe = useCallback((o: Order) => {
    setSelectedOrder(o);
    setDetailJaAberto(true);
    setDetailModalOpen(true);
    // Grava o id na URL para F5 e link compartilhado reabrirem o mesmo pedido.
    abrirPedido(o.id);
  }, [abrirPedido]);
  const fecharDetalhe = useCallback((aberto: boolean) => {
    setDetailModalOpen(aberto);
    if (!aberto) {
      setSelectedOrder(null);
      fecharPedido();
    }
  }, [fecharPedido]);
  // Etapa 148: abrir empilha (`?novo=1`) para o Voltar do navegador fechar o
  // wizard — o mesmo Voltar que fecha o detalhe (`?pedido=`).
  const abrirNovoPedido = useCallback(() => {
    setNovoJaAberto(true);
    setNovoParam('1');
  }, [setNovoParam]);
  const fecharNovoPedido = useCallback((aberto: boolean) => {
    if (!aberto) setNovoParam('');
  }, [setNovoParam]);
  // Item 633 (UX-081): acao primaria no canto superior direito do cabecalho.
  const acoesDoCabecalho = useMemo<HeaderAction[]>(
    () => [{ label: 'Novo Pedido', icon: Plus, onClick: abrirNovoPedido, variant: 'gradient' }],
    [abrirNovoPedido],
  );
  useHeaderActions(acoesDoCabecalho);
  // UX-105: o FAB do mobile dispara a acao primaria da rota como evento, para
  // nao acoplar o layout ao dialog desta pagina.
  useEffect(() => {
    document.addEventListener('lalamove:novo-pedido', abrirNovoPedido);
    return () => document.removeEventListener('lalamove:novo-pedido', abrirNovoPedido);
  }, [abrirNovoPedido]);
  // O wizard e dirigido pela URL: `?novo=1` aberto, sem ele fechado. Fechar
  // (X, Esc, Cancelar) limpa o parametro; o Voltar desfaz so essa abertura.
  const novoAberto = novoParam === '1';
  useEffect(() => {
    if (!novoAberto) return;
    setNovoJaAberto(true);
  }, [novoAberto]);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const queryClient = useQueryClient();
  const { data: ordersData, isLoading, error, isFetching } = useRecentOrders(currentPage, statusFilter, q, pageSize);
  const { data: orderStats } = useOrderStats(statusFilter, q);
  const orders = useMemo(() => ordersData?.orders || [], [ordersData]);
  // Lista vazia devolve `totalPages: 0`; pagina 1 continua valida e o efeito
  // de correcao abaixo (item 572) nao pode reescrever a URL sem precisar.
  const totalPages = Math.max(1, ordersData?.totalPages ?? 1);
  const totalCount = ordersData?.totalCount ?? 0;

  // Etapa 170 (KPI 3): `achar_pedido` vai da digitação ate o pedido aparecer.
  useEffect(() => {
    if (searchQuery.trim().length >= 3) iniciarTarefa('achar_pedido');
  }, [searchQuery]);
  useEffect(() => {
    if (q.trim().length >= 3 && !isLoading && orders.length > 0) concluirTarefa('achar_pedido');
  }, [q, isLoading, orders.length]);

  // B-XXX (item 572): `?page=999` levava o range para além do fim e a tela
  // mostrava "nenhum pedido" em vez da última página. Corrige a página na URL
  // (replace, sem criar histórico) quando a resposta já chegou.
  useEffect(() => {
    if (!ordersData || currentPage <= totalPages) return;
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (totalPages > 1) next.set('page', String(totalPages));
      else next.delete('page');
      return next;
    }, { replace: true });
  }, [ordersData, currentPage, totalPages, setSearchParams]);

  const handleRefresh = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: qk.recentOrders.all() });
    setLastUpdated(new Date());
  }, [queryClient]);

  // UX-146/UX-147: a busca global manda `?highlight=<id>` para cá. Vira
  // `?pedido=<id>` (id em estado, não objeto parcial) e o `usePedidoPorId`
  // abaixo busca o registro completo — na página carregada ou fora dela.
  useEffect(() => {
    if (!highlightId) return;
    abrirPedido(highlightId);
    clearHighlight();
  }, [highlightId, abrirPedido, clearHighlight]);

  // O detalhe é dirigido pela URL: enquanto `?pedido=` existir, o modal mostra
  // o registro completo (da página carregada ou buscado no banco).
  const { pedido: pedidoDaUrl, buscando: buscandoPedido, naoEncontrado: pedidoNaoEncontrado } =
    usePedidoPorId(pedidoId, ordersData?.orders);

  useEffect(() => {
    if (!pedidoDaUrl) return;
    setSelectedOrder(pedidoDaUrl);
    setDetailJaAberto(true);
    setDetailModalOpen(true);
  }, [pedidoDaUrl]);

  // O detalhe e dirigido pela URL tambem para FECHAR: o Voltar do navegador (e o
  // do cabecalho, que usa `navigate(-1)`) tira o `?pedido=` do endereco, entao o
  // modal precisa acompanhar — antes ficava aberto sobre a lista (etapa 187).
  useEffect(() => {
    if (pedidoId) return;
    setDetailModalOpen(false);
    setSelectedOrder(null);
  }, [pedidoId]);

  useEffect(() => {
    if (!pedidoId || !pedidoNaoEncontrado || pedidoAvisado.current === pedidoId) return;
    pedidoAvisado.current = pedidoId;
    toast.error('Pedido não encontrado', {
      description: 'O link aponta para um pedido que não existe mais neste sistema.',
    });
    fecharPedido();
  }, [pedidoId, pedidoNaoEncontrado, fecharPedido]);
  // A busca é feita no banco (useRecentOrders), que pagina de 20 em 20: filtrar
  // de novo aqui esconderia pedidos de outras páginas.
  const filteredOrders = orders;

  // Etapa 193: o botao Exportar nao tinha onClick. Exporta TODOS os pedidos do
  // filtro atual (nao so os 20 da pagina), senao a planilha ficaria incompleta
  // sem o usuario saber.
  const [exporting, setExporting] = useState(false);
  const handleExport = useCallback(async (formato: 'csv' | 'xlsx') => {
    setExporting(true);
    try {
      const { fetchAllOrders } = await import('@/hooks/useRecentOrders');
      const { exportToCSV } = await import('@/lib/exportUtils');
      const { exportToExcel } = await import('@/lib/exportExcel');
      const todos = await fetchAllOrders(statusFilter, q);
      if (todos.length === 0) {
        toast.info('Nada para exportar', { description: 'Nenhum pedido encontrado com os filtros atuais.' });
        return;
      }
      const linhas = todos.map((o) => ({
        'ID Lalamove': o.lalamoveId,
        'Pedido interno': o.internalOrderId ?? '',
        Status: o.status,
        Cliente: o.customerName,
        'Telefone cliente': o.customerPhone === TELEFONE_RESTRITO ? '' : o.customerPhone,
        Coleta: o.pickupAddress,
        Entrega: o.deliveryAddress,
        Motorista: o.driverName ?? '',
        'Telefone motorista': o.driverPhone === TELEFONE_RESTRITO ? '' : (o.driverPhone ?? ''),
        'Agendado para': o.scheduledAt ? format(o.scheduledAt, 'dd/MM/yyyy HH:mm') : '',
        'Entrega estimada': o.estimatedDelivery ? format(o.estimatedDelivery, 'dd/MM/yyyy HH:mm') : '',
        'Entrega realizada': o.actualDelivery ? format(o.actualDelivery, 'dd/MM/yyyy HH:mm') : '',
        'Custo': o.totalCost,
        Moeda: o.currency,
        Veiculo: o.vehicleType,
      }));
      const base = `pedidos-${format(new Date(), 'yyyyMMdd-HHmm')}`;
      if (formato === 'csv') exportToCSV(linhas, base);
      else await exportToExcel([{ name: 'Pedidos', rows: linhas }], base);
      toast.success(`${linhas.length} pedido(s) exportado(s)`);
    } catch (e) {
      toast.error('Falha ao exportar', { description: e instanceof Error ? e.message : String(e) });
    } finally {
      setExporting(false);
    }
  }, [statusFilter, q]);

  // Etapa 230: os quatro numeros vem do banco (useOrderStats), no escopo do
  // filtro inteiro — nao da pagina de 20. `totalCount` e o fallback enquanto a
  // primeira contagem nao chega.
  const stats = useMemo(() => ({
    total: orderStats?.total ?? totalCount,
    inProgress: orderStats?.inProgress ?? 0,
    completed: orderStats?.completed ?? 0,
    cancelled: orderStats?.cancelled ?? 0,
  }), [orderStats, totalCount]);

  if (isLoading) {
    return (
      <div className="flex flex-col gap-4 md:gap-6 p-3 sm:p-4 md:p-6">
        <div className="flex items-center gap-4"><Skeleton className="w-12 h-12 rounded-xl" /><div className="space-y-2"><Skeleton className="h-8 w-32" /><Skeleton className="h-4 w-48" /></div></div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-4">{[1,2,3,4].map(i => <Card key={i} variant="glass"><CardContent className="p-4"><Skeleton className="h-16 w-full" /></CardContent></Card>)}</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3 sm:gap-4">{[1,2,3,4,5,6].map(i => <Card key={i} variant="glass"><CardContent className="p-4 space-y-4"><Skeleton className="h-20 w-full" /><Skeleton className="h-12 w-full" /></CardContent></Card>)}</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="h-full flex flex-col p-6 animate-fade-in">
        <div className="flex-1 flex items-center justify-center">
          <Card variant="glass" className="border-destructive/30 max-w-md">
            <CardContent className="p-8 text-center">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-destructive/20 to-rose/20 flex items-center justify-center mx-auto mb-4"><AlertTriangle aria-hidden="true" className="w-8 h-8 text-destructive" /></div>
              <h3 className="text-lg font-semibold text-foreground mb-2">Erro ao Carregar</h3>
              <p className="text-muted-foreground">Não foi possível carregar os pedidos</p>
              <Button onClick={handleRefresh} variant="outline" className="mt-4"><RefreshCw aria-hidden="true" className="w-4 h-4 mr-2" />Tentar Novamente</Button>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <PullToRefresh onRefresh={handleRefresh} className="h-full">
      <div className="flex flex-col gap-4 md:gap-6 p-3 sm:p-4 md:p-6 animate-fade-in">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
          <div className="flex items-center gap-3 sm:gap-4">
            <div className="relative">
              <div className="absolute inset-0 bg-gradient-to-br from-success to-emerald rounded-xl sm:rounded-2xl blur-xl opacity-50 animate-pulse" />
              <div className="relative p-2.5 sm:p-3.5 rounded-xl sm:rounded-2xl bg-gradient-to-br from-success to-emerald shadow-lg shadow-success/25">
                <Package aria-hidden="true" className="w-5 h-5 sm:w-6 sm:h-6 text-success-foreground" />
              </div>
            </div>
            <div className="min-w-0">
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight"><span className="gradient-text">Pedidos</span></h2>
              <p className="text-xs sm:text-sm text-muted-foreground flex items-center gap-1.5 sm:gap-2"><Sparkles aria-hidden="true" className="w-3 h-3 text-accent" /><span className="truncate">Gerencie entregas Lalamove</span></p>
            </div>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="sm:hidden"><DataRefreshIndicator lastUpdated={lastUpdated} isRefreshing={isFetching} onRefresh={handleRefresh} variant="minimal" /></div>
            <IconButton variant="outline" label="Atualizar pedidos" className="bg-secondary/50 hidden sm:flex h-9 w-9 sm:h-10 sm:w-10" onClick={handleRefresh} disabled={isFetching} icon={<RefreshCw aria-hidden="true" className={cn("w-4 h-4", isFetching && "animate-spin")} />} />
            <Button variant="outline" size="sm" className="bg-secondary/50 h-9 sm:h-10 px-2.5 sm:px-4" onClick={() => setFetchDialogOpen(true)}><Search aria-hidden="true" className="w-4 h-4 sm:mr-2" /><span className="hidden sm:inline">Buscar por ID</span></Button>
            <Button variant="outline" size="sm" className="bg-secondary/50 h-9 sm:h-10 px-2.5 sm:px-4" onClick={() => setImportDialogOpen(true)}><Upload aria-hidden="true" className="w-4 h-4 sm:mr-2" /><span className="hidden sm:inline">Importar CSV</span></Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" disabled={exporting} className="bg-secondary/50 h-9 sm:h-10 px-2.5 sm:px-4" title="Exporta todos os pedidos dos filtros atuais, não só os desta página">
                  {exporting ? <Loader2 aria-hidden="true" className="w-4 h-4 sm:mr-2 animate-spin" /> : <Download aria-hidden="true" className="w-4 h-4 sm:mr-2" />}
                  <span className="hidden sm:inline">{exporting ? 'Exportando...' : 'Exportar'}</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-64">
                <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">
                  Todos os pedidos dos filtros atuais ({totalCount})
                </DropdownMenuLabel>
                <DropdownMenuItem onClick={() => void handleExport('csv')}>CSV (.csv)</DropdownMenuItem>
                <DropdownMenuItem onClick={() => void handleExport('xlsx')}>Excel (.xlsx)</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        <div className="hidden sm:block"><DataRefreshIndicator lastUpdated={lastUpdated} isRefreshing={isFetching} onRefresh={handleRefresh} variant="compact" /></div>

        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-4">
          {[
            { icon: Package, value: stats.total, label: 'Total', variant: 'primary' as const },
            { icon: Truck, value: stats.inProgress, label: 'Em andamento', variant: 'warning' as const },
            { icon: CheckCircle2, value: stats.completed, label: 'Concluídos', variant: 'success' as const },
            { icon: XCircle, value: stats.cancelled, label: 'Cancelados', variant: 'destructive' as const },
          ].map((stat, index) => (
            <Card 
              key={stat.label} 
              variant={
                stat.variant === 'primary' ? 'gradientPrimary' :
                stat.variant === 'success' ? 'gradientSuccess' :
                stat.variant === 'warning' ? 'gradientWarning' :
                'gradientDestructive'
              }
              hover="lift" 
              className="animate-fade-up overflow-hidden" 
              style={{ animationDelay: `${index * 75}ms` }}
            >
              <CardContent className="p-3 sm:p-4 relative">
                <div className="flex items-center gap-2 sm:gap-3">
                  <div className={cn("p-2 sm:p-2.5 rounded-lg sm:rounded-xl shadow-lg",
                    stat.variant === 'primary' && "bg-gradient-to-br from-primary/30 to-accent/20",
                    stat.variant === 'success' && "bg-gradient-to-br from-success/30 to-emerald/20",
                    stat.variant === 'warning' && "bg-gradient-to-br from-warning/30 to-amber/20",
                    stat.variant === 'destructive' && "bg-gradient-to-br from-destructive/30 to-rose/20"
                  )}>
                    <stat.icon className={cn("w-4 h-4 sm:w-5 sm:h-5",
                      stat.variant === 'primary' && "text-primary", stat.variant === 'success' && "text-success",
                      stat.variant === 'warning' && "text-warning", stat.variant === 'destructive' && "text-destructive"
                    )} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xl sm:text-3xl font-bold text-foreground">{stat.value}</p>
                    <p title={stat.label} className="text-xs sm:text-xs text-muted-foreground font-medium truncate">{stat.label}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Filters */}
        <Card variant="glass" className="animate-fade-up" style={{ animationDelay: '150ms' }}>
          <CardContent className="p-3 sm:p-4">
            <div className="flex flex-col gap-3 sm:gap-4">
              <div className="flex-1">
                <div className="relative">
                  <Search aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Buscar por ID, cliente..."
                    className="pl-9 bg-secondary/50 border-border/50 h-10"
                  />
                </div>
                {usesUnsupportedOperator(searchQuery) && (
                  <p className="mt-1.5 text-xs text-warning">
                    Procure pelo texto exato. Os operadores de busca avançada não valem nesta tela.
                  </p>
                )}
              </div>
              <div className="flex gap-1.5 sm:gap-2 overflow-x-auto pb-1 -mx-1 px-1 scrollbar-none">
                {['ALL', 'PENDING', 'ON_GOING', 'PICKED_UP', 'COMPLETED', 'CANCELLED'].map((status) => (
                  <Button key={status} variant={statusFilter === status ? 'gradient' : 'outline'} size="sm"
                    onClick={() => trocarStatus(status as OrderStatus | 'ALL')}
                    className={cn("shrink-0 h-8 px-2.5 sm:px-3 text-xs sm:text-sm", statusFilter !== status ? 'bg-secondary/50' : '')}
                  >
                    {status === 'ALL' ? 'Todos' : statusConfig[status as OrderStatus].label}
                  </Button>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Orders Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3 sm:gap-4 flex-1 overflow-y-auto">
          <AnimatePresence mode="popLayout" initial={false}>
            {filteredOrders.map((order, index) => (
              <OrderCard key={order.id} order={order} index={index} searchQuery={searchQuery}
                onViewDetails={abrirDetalhe}
              />
            ))}
          </AnimatePresence>
        </div>

        {filteredOrders.length === 0 && !isLoading && (
          <EmptyState
            icon={<Package aria-hidden="true" className="w-6 h-6" />}
            title="Nenhum pedido encontrado"
            description="Tente ajustar os filtros de busca"
            action={{ label: 'Novo pedido', onClick: abrirNovoPedido }}
            className="flex-1 animate-fade-in"
          />
        )}

        {(totalPages > 1 || totalCount > 20) && (
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between py-2">
            <p className="text-sm text-muted-foreground">Página {currentPage} de {totalPages} · {totalCount} pedidos</p>
            <div className="flex items-center gap-2">
              <Select value={String(pageSize)} onValueChange={(v) => setPageSize(Number(v) as PageSize)}>
                <SelectTrigger className="h-9 w-[130px]" aria-label="Pedidos por página">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="20">20 por página</SelectItem>
                  {PAGE_SIZE_OPTIONS.map((n) => (
                    <SelectItem key={n} value={String(n)}>{n} por página</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button variant="outline" size="sm" disabled={currentPage <= 1 || isFetching} onClick={() => setCurrentPage(p => p - 1)} className="h-9"><ChevronLeft aria-hidden="true" className="w-4 h-4 mr-1" />Anterior</Button>
              <Button variant="outline" size="sm" disabled={currentPage >= totalPages || isFetching} onClick={() => setCurrentPage(p => p + 1)} className="h-9">Próxima<ChevronRight aria-hidden="true" className="w-4 h-4 ml-1" /></Button>
            </div>
          </div>
        )}

        {detailJaAberto && (
          <Suspense fallback={<DialogSkeleton rotulo="Carregando detalhes do pedido" />}>
            <OrderDetailModal order={selectedOrder} open={detailModalOpen} onOpenChange={fecharDetalhe} />
          </Suspense>
        )}
        {buscandoPedido && <DialogSkeleton rotulo="Buscando o pedido do link" />}
        <FetchOrderDialog open={fetchDialogOpen} onOpenChange={setFetchDialogOpen} onSuccess={handleRefresh} />
        <ImportCSVDialog open={importDialogOpen} onOpenChange={setImportDialogOpen} onSuccess={handleRefresh} />
        {novoJaAberto && (
          <Suspense fallback={<DialogSkeleton rotulo="Carregando novo pedido" />}>
            <NewOrderDialog open={novoAberto} onOpenChange={fecharNovoPedido} onSuccess={handleRefresh} />
          </Suspense>
        )}
      </div>
    </PullToRefresh>
  );
}
