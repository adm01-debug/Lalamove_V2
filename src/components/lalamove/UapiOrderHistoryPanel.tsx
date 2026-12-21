import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Download, Loader2, PackageSearch, ExternalLink } from 'lucide-react';
import { toast } from 'sonner';
import {
  useUapiOrderHistory,
  flattenOrderPages,
  lastPageFreshness,
  useDownloadReceipt,
  UapiError,
} from '@/hooks/useLalamoveUapi';
import { formatFen, formatUapiTime } from '@/lib/uapiFormat';
import { isUapiSessionMissing } from '@/lib/uapiErrors';
import { UapiSessionRequired } from '@/components/lalamove/UapiSessionRequired';
import { UapiSnapshotBadge } from '@/components/lalamove/UapiSnapshotBadge';
import { DataErrorBanner } from '@/components/ui/data-error-banner';

/** Etapa 20 + 21 — histórico com cursor real e download de comprovante. */
export function UapiOrderHistoryPanel() {
  const { data, isLoading, isError, error, fetchNextPage, hasNextPage, isFetchingNextPage, refetch } =
    useUapiOrderHistory();
  const receipt = useDownloadReceipt();

  const orders = flattenOrderPages(data?.pages);

  const handleReceipt = async (orderUuid: string) => {
    // Etapa 212: o comprovante so fica pronto depois de um await, e nesse ponto o
    // navegador ja nao considera mais a acao como gesto do usuario — abrir a aba
    // so entao faz o popup ser bloqueado sem nenhum erro. A aba e aberta vazia
    // ainda dentro do clique e so aponta para o comprovante quando ele chega.
    // `noopener` nao vai nos features porque ele faria `window.open` devolver
    // null mesmo quando a aba abre; o `opener` e cortado na mao.
    const win = window.open('about:blank', '_blank');
    if (win) win.opener = null;

    try {
      const url = await receipt.mutateAsync(orderUuid);
      if (win) {
        win.location.href = url;
        return;
      }
      toast.success('Comprovante pronto', {
        description: 'Seu navegador bloqueou a abertura automatica.',
        action: { label: 'Abrir comprovante', onClick: () => window.open(url, '_blank', 'noopener,noreferrer') },
      });
    } catch (err) {
      if (win) win.close();
      const message = err instanceof UapiError ? err.message : 'Falha ao obter o comprovante';
      toast.error(message, { description: err instanceof UapiError ? err.hint : undefined });
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <PackageSearch aria-hidden="true" className="h-4 w-4" />
          Histórico Lalamove (cursor)
        </CardTitle>
        <UapiSnapshotBadge info={lastPageFreshness(data?.pages)} />
        <CardDescription>
          Paginação por cursor oficial (`last_id`), sem duplicatas entre páginas.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {isLoading && (
          <div className="space-y-2">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-14 w-full" />
            ))}
          </div>
        )}

        {isError && isUapiSessionMissing(error) && (
          <UapiSessionRequired onRetry={() => void refetch()} retrying={isFetchingNextPage} />
        )}

        {isError && !isUapiSessionMissing(error) && (
          <DataErrorBanner
            message={
              error instanceof UapiError ? error.message : 'Falha ao carregar o histórico.'
            }
            details={error instanceof UapiError ? error.hint : undefined}
            onRetry={() => void refetch()}
            retrying={isFetchingNextPage}
          />
        )}

        {!isLoading && !isError && orders.length === 0 && (
          <p className="text-sm text-muted-foreground">Nenhum pedido encontrado na conta Lalamove.</p>
        )}

        <ul className="space-y-2">
          {orders.map((order) => (
            <li
              key={order.order_uuid}
              className="flex flex-col gap-2 rounded-md border border-border bg-card p-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-foreground">
                  {order.order_display_id || order.order_uuid}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  {order.from_address || '—'} → {order.to_address || '—'}
                </p>
                <p className="text-xs text-muted-foreground">{formatUapiTime(order.create_time)}</p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <Badge variant="secondary">{formatFen(order.total_fee_fen)}</Badge>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleReceipt(order.order_uuid)}
                  disabled={receipt.isPending}
                  aria-label={`Baixar comprovante do pedido ${order.order_display_id || order.order_uuid} - abre em nova aba`}
                >
                  <Download className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                  Comprovante
                  <ExternalLink className="ml-1 h-3 w-3" aria-hidden="true" />
                </Button>
              </div>
            </li>
          ))}
        </ul>

        {hasNextPage && (
          <Button
            variant="outline"
            className="w-full"
            onClick={() => void fetchNextPage()}
            disabled={isFetchingNextPage}
          >
            {isFetchingNextPage ? (
              <>
                <Loader2 aria-hidden="true" className="mr-2 h-4 w-4 animate-spin" />
                Carregando...
              </>
            ) : (
              'Carregar mais'
            )}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
