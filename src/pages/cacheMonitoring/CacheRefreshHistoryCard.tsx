import { History } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { QueryState } from '@/components/ui/query-state';
import { formatDistanceToNow } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { useCacheRefreshHistory } from '@/hooks/useCacheViews';

/**
 * `useCacheRefreshHistory` existia sem chamador e ainda lia `cache_status`, que
 * tem uma linha por view: nenhuma tela mostrava o historico de execucoes nem a
 * mensagem de erro de um refresh que falhou. O card so e montado para admin,
 * porque a policy "Admins read cache refresh log" (migration 20261123150000) nao
 * cobre manager, e a rota /cache-monitoring e de manager.
 */
function duracao(ms: number | null): string {
  if (ms === null) return '—';
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60_000) return `${(ms / 1000).toFixed(1)}s`;
  return `${Math.round(ms / 60_000)}min`;
}

const STATUS_VARIANTE: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = {
  success: 'default',
  failed: 'destructive',
  running: 'secondary',
};

const STATUS_ROTULO: Record<string, string> = {
  success: 'sucesso',
  failed: 'falha',
  running: 'em andamento',
};

export function CacheRefreshHistoryCard() {
  const { data: execucoes, isLoading, isError, error, refetch } = useCacheRefreshHistory();

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <History aria-hidden="true" className="h-4 w-4" />
          Histórico de atualizações
        </CardTitle>
        <CardDescription>
          Últimas execuções de <code className="text-xs">refresh_cache_view</code>, com quem disparou
          e o erro quando houve.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <QueryState isLoading loadingText="Carregando histórico..." />
        ) : isError ? (
          <QueryState
            isError
            error={error}
            onRetry={() => {
              void refetch();
            }}
            errorText="Não foi possível carregar o histórico"
          />
        ) : !execucoes || execucoes.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            Nenhuma atualização registrada ainda. O cron horário grava aqui a cada execução.
          </p>
        ) : (
          <ul className="space-y-2">
            {execucoes.map((execucao) => (
              <li
                key={execucao.id}
                className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-border/50 p-3"
              >
                <span className="font-mono text-xs text-foreground">{execucao.view_name}</span>
                <Badge variant={STATUS_VARIANTE[execucao.status] ?? 'outline'}>
                  {STATUS_ROTULO[execucao.status] ?? execucao.status}
                </Badge>
                <span className="text-xs text-muted-foreground">
                  {formatDistanceToNow(new Date(execucao.refresh_started_at), {
                    addSuffix: true,
                    locale: ptBR,
                  })}
                </span>
                <span className="font-mono text-xs text-muted-foreground">
                  {duracao(execucao.refresh_duration_ms)}
                </span>
                {execucao.row_count !== null && (
                  <span className="text-xs text-muted-foreground">
                    {execucao.row_count.toLocaleString('pt-BR')} linhas
                  </span>
                )}
                <span className="text-xs text-muted-foreground">por {execucao.triggered_by}</span>
                {execucao.error_message && (
                  <p className="w-full text-xs text-destructive">{execucao.error_message}</p>
                )}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
