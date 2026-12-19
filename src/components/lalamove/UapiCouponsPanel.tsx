import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Ticket, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import {
  useUapiCoupons,
  useExchangeCoupon,
  UapiError,
  COUPONS_PAGE_SIZE,
} from '@/hooks/useLalamoveUapi';
import { UapiWriteQueueNotice } from './UapiWriteQueueNotice';
import { formatFen, formatUapiTime } from '@/lib/uapiFormat';
import { isUapiSessionMissing } from '@/lib/uapiErrors';
import { UapiSessionRequired } from '@/components/lalamove/UapiSessionRequired';
import { UapiSnapshotBadge } from '@/components/lalamove/UapiSnapshotBadge';
import { DataErrorBanner } from '@/components/ui/data-error-banner';

/** Etapa 22 — resgate e listagem de cupons com erros `qp` traduzidos. */
export function UapiCouponsPanel() {
  const [code, setCode] = useState('');
  // Etapa 267 — a UAPI pagina de 20 em 20; sem este estado o cupom da pagina 2
  // ficava inacessivel e a tela nao avisava que havia mais.
  const [page, setPage] = useState(1);
  const { data, isLoading, isError, error, isFetching, refetch } = useUapiCoupons(page);
  const exchange = useExchangeCoupon();

  const coupons = data?.items ?? [];
  const paginaCheia = coupons.length >= COUPONS_PAGE_SIZE;

  const handleExchange = async () => {
    if (!code.trim()) {
      toast.error('Informe o código do cupom.');
      return;
    }
    try {
      const r = await exchange.mutateAsync(code);
      toast.success(
        r.queued
          ? 'Resgate registrado — a Lalamove aplica em instantes. Acompanhe abaixo.'
          : 'Cupom resgatado com sucesso!',
      );
      setCode('');
    } catch (err) {
      if (err instanceof UapiError) {
        toast.error(err.message, { description: err.hint });
      } else {
        toast.error('Falha ao resgatar o cupom.');
      }
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Ticket aria-hidden="true" className="h-4 w-4" />
          Cupons
        </CardTitle>
        <UapiSnapshotBadge info={data?.freshness} />
        <CardDescription>
          Resgate códigos promocionais. Erros da Lalamove são traduzidos para PT-BR.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex gap-2">
          <Input
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="Código do cupom"
            aria-label="Código do cupom"
            className="font-mono"
          />
          <Button onClick={handleExchange} disabled={exchange.isPending || !code.trim()}>
            {exchange.isPending ? <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" /> : 'Resgatar'}
          </Button>
        </div>

        {isLoading && <Skeleton className="h-20 w-full" />}

        {isError && isUapiSessionMissing(error) && (
          <UapiSessionRequired onRetry={() => void refetch()} retrying={isFetching} />
        )}

        {isError && !isUapiSessionMissing(error) && (
          <DataErrorBanner
            message={error instanceof UapiError ? error.message : 'Falha ao carregar os cupons.'}
            details={error instanceof UapiError ? error.hint : undefined}
            onRetry={() => void refetch()}
            retrying={isFetching}
          />
        )}

        {!isLoading && !isError && coupons.length === 0 && (
          <p className="text-sm text-muted-foreground">Nenhum cupom disponível na conta.</p>
        )}

        <ul className="space-y-2">
          {coupons.map((coupon, index) => (
            <li
              key={coupon.coupon_id ?? index}
              className="flex items-center justify-between rounded-md border border-border p-3"
            >
              <div className="min-w-0">
                <p title={coupon.name || 'Cupom'} className="truncate text-sm font-medium text-foreground">{coupon.name || 'Cupom'}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {coupon.description || 'Sem descrição'} · expira em {formatUapiTime(coupon.expire_time)}
                </p>
              </div>
              <Badge>{formatFen(coupon.amount_fen)}</Badge>
            </li>
          ))}
        </ul>

        {!isLoading && !isError && (page > 1 || paginaCheia) && (
          <div className="flex items-center justify-between">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1 || isFetching}
            >
              <ChevronLeft aria-hidden="true" className="mr-1 h-4 w-4" />
              Anterior
            </Button>
            <span className="text-xs text-muted-foreground">Página {page}</span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => p + 1)}
              disabled={!paginaCheia || isFetching}
            >
              Próxima
              <ChevronRight aria-hidden="true" className="ml-1 h-4 w-4" />
            </Button>
          </div>
        )}

        <UapiWriteQueueNotice actions={['exchange-coupon']} />
      </CardContent>
    </Card>
  );
}
