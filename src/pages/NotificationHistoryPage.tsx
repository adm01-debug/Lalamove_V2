import { useNotificationHistory } from '@/hooks/useNotificationHistory';
import { useSearchParamsState } from '@/hooks/useSearchParamsState';
import { useListaProgressiva } from '@/hooks/useListaProgressiva';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Table, TableBody, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Bell, XCircle, RefreshCw, Filter } from 'lucide-react';
import { StatsCards } from './notificationHistory/StatsCards';
import { NotificationRow } from './notificationHistory/NotificationRow';
import { PendingGeoEventsCard } from './notificationHistory/PendingGeoEventsCard';

const CANAIS = ['ALL', 'whatsapp', 'sms', 'email', 'slack', 'zapp_grupo', 'zapp_message', 'bitrix24', 'n8n'] as const;
const STATUS_ENVIO = [
  'ALL',
  'pending',
  'sent',
  'delivered',
  'failed',
  'queued',
  'read',
  'uncertain',
  'expired',
  'suppressed',
] as const;

export function NotificationHistoryPage() {
  // Etapa 153: filtro usa replace; so a troca de aba empilha historico.
  const [channelFilter, setChannelFilter] = useSearchParamsState('canal', 'ALL', CANAIS, { replace: true });
  const [statusFilter, setStatusFilter] = useSearchParamsState('status', 'ALL', STATUS_ENVIO, { replace: true });

  const {
    data: notifications,
    isLoading,
    error,
    refetch,
  } = useNotificationHistory({
    channel: channelFilter,
    status: statusFilter,
  });

  // Etapa 90: o ledger devolve 200 linhas por consulta e a tabela montava todas de
  // uma vez. O corte e de renderizacao: os contadores acima seguem vendo a lista toda.
  const [listaProgressiva, sentinelaRef] = useListaProgressiva(notifications?.length ?? 0, {
    inicial: 50,
    passo: 50,
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-foreground">Histórico de Notificações</h2>
          <p className="text-muted-foreground">
            Acompanhe o status de entrega das notificações enviadas
          </p>
        </div>
        <Button variant="outline" onClick={() => refetch()} className="gap-2">
          <RefreshCw aria-hidden="true" className="w-4 h-4" />
          Atualizar
        </Button>
      </div>

      {/* Stats */}
      <StatsCards />

      <PendingGeoEventsCard />

      {/* Filters */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Filter aria-hidden="true" className="w-4 h-4 text-muted-foreground" />
              <CardTitle className="text-base">Filtros</CardTitle>
            </div>
            <CardDescription>
              {notifications?.length || 0} notificação(ões) encontrada(s)
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-4">
            <div className="w-48">
              <Select value={channelFilter} onValueChange={setChannelFilter}>
                <SelectTrigger aria-label="Canal">
                  <SelectValue placeholder="Canal" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Todos os Canais</SelectItem>
                  <SelectItem value="whatsapp">WhatsApp</SelectItem>
                  <SelectItem value="sms">SMS</SelectItem>
                  <SelectItem value="email">Email</SelectItem>
                  <SelectItem value="slack">Slack</SelectItem>
                  <SelectItem value="zapp_grupo">Zapp (grupos)</SelectItem>
                  <SelectItem value="zapp_message">Zapp (colaborador)</SelectItem>
                  <SelectItem value="bitrix24">Bitrix24 (desativado)</SelectItem>
                  <SelectItem value="n8n">N8N</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="w-48">
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger aria-label="Status">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Todos os Status</SelectItem>
                  <SelectItem value="pending">Pendente</SelectItem>
                  <SelectItem value="sent">Enviado</SelectItem>
                  <SelectItem value="delivered">Entregue</SelectItem>
                  <SelectItem value="failed">Falhou</SelectItem>
                  <SelectItem value="queued">Na fila</SelectItem>
                  <SelectItem value="read">Lida</SelectItem>
                  <SelectItem value="uncertain">Incerta</SelectItem>
                  <SelectItem value="expired">Expirada</SelectItem>
                  <SelectItem value="suppressed">Suprimida</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-8 space-y-4">
              {[1, 2, 3, 4, 5].map((i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : error ? (
            <div className="p-8 text-center">
              <XCircle aria-hidden="true" className="w-12 h-12 text-destructive mx-auto mb-4" />
              <p className="text-destructive">Erro ao carregar histórico: {error.message}</p>
            </div>
          ) : notifications?.length === 0 ? (
            <EmptyState
              icon={<Bell aria-hidden="true" className="w-6 h-6" />}
              title="Nenhuma notificação encontrada"
              description={
                channelFilter !== 'ALL' || statusFilter !== 'ALL'
                  ? 'Nenhum envio corresponde aos filtros selecionados.'
                  : 'As notificações enviadas aparecerão aqui.'
              }
              action={
                channelFilter !== 'ALL' || statusFilter !== 'ALL'
                  ? {
                      label: 'Limpar filtros',
                      onClick: () => {
                        setChannelFilter('ALL');
                        setStatusFilter('ALL');
                      },
                    }
                  : undefined
              }
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Canal</TableHead>
                  <TableHead>Destinatário</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Tipo de Alerta</TableHead>
                  <TableHead>Enviado</TableHead>
                  <TableHead>Criado</TableHead>
                  <TableHead>Retries</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {notifications?.slice(0, listaProgressiva.visiveis).map((notification) => (
                  <NotificationRow key={notification.id} notification={notification} />
                ))}
              </TableBody>
            </Table>
          )}
          {listaProgressiva.temMais && (
            <div ref={sentinelaRef} className="flex flex-col items-center gap-1 pt-4">
              <Button variant="outline" size="sm" onClick={listaProgressiva.carregarMais}>
                Mostrar mais envios
              </Button>
              <span className="text-xs text-muted-foreground">
                Exibindo {listaProgressiva.visiveis} de {notifications?.length ?? 0}
              </span>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
