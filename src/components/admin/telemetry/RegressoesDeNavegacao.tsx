import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { QueryState } from '@/components/ui/query-state';
import { useNavegacaoRegressoes } from '@/hooks/useNavegacaoRegressoes';
import { TrendingDown } from 'lucide-react';

/**
 * Etapa 181 (UX-181): ultimas regressoes de navegacao relatadas pelo cron
 * semanal. "Voltar do navegador" compara a taxa por tela aberta com a janela
 * anterior (alerta acima de 20%); "tela sem saida" e uma rota que passou a
 * terminar em `dead_end` (ficou >= 3 s sem clique interno e saiu pelo Voltar
 * do navegador).
 */

const DIAS_MINIMOS = 30;

function quando(iso: string): string {
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return '—';
  return data.toLocaleDateString('pt-BR');
}

export function RegressoesDeNavegacao({ horas }: { horas: number }) {
  const dias = Math.max(DIAS_MINIMOS, Math.round(horas / 24));
  const consulta = useNavegacaoRegressoes(dias);
  const linhas = consulta.data ?? [];

  return (
    <Card data-testid="regressoes-de-navegacao">
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <TrendingDown aria-hidden="true" className="h-4 w-4" />
          Regressões de navegação
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-xs text-muted-foreground">
          Verificado toda segunda às 08:00: avisa quando o Voltar do navegador piora mais de 20% ou
          quando uma rota nova passa a ter beco sem saída. Alertas criados nos últimos {dias} dias.
        </p>
        <QueryState
          isLoading={consulta.isLoading}
          isError={Boolean(consulta.error)}
          error={consulta.error ?? undefined}
          isEmpty={linhas.length === 0}
          onRetry={() => void consulta.refetch()}
          errorText="Não foi possível carregar as regressões de navegação."
          emptyText="Nenhuma regressão de navegação relatada no período."
        >
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <caption className="sr-only">Regressões de navegação relatadas</caption>
              <thead>
                <tr className="text-left text-xs text-muted-foreground border-b border-border">
                  <th scope="col" className="py-2 pr-3 font-medium">Quando</th>
                  <th scope="col" className="py-2 pr-3 font-medium">Tela</th>
                  <th scope="col" className="py-2 pl-3 font-medium">O que mudou</th>
                </tr>
              </thead>
              <tbody>
                {linhas.map((linha) => (
                  <tr key={linha.id} className="border-b border-border/40 last:border-0">
                    <td className="py-2 pr-3 text-xs text-muted-foreground whitespace-nowrap">
                      {quando(linha.created_at)}
                    </td>
                    <td className="py-2 pr-3 font-mono text-xs">
                      {linha.metadata?.rota ?? 'Todas as telas'}
                    </td>
                    <td className="py-2 pl-3 text-xs">{linha.title}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </QueryState>
      </CardContent>
    </Card>
  );
}