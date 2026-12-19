import { useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { QueryState } from '@/components/ui/query-state';
import { useNavegacaoTarefas, type NavegacaoTarefaLinha } from '@/hooks/useNavegacaoTarefas';
import { Timer } from 'lucide-react';

/**
 * Etapa 170 (KPI 3): tempo das 4 tarefas-chave do operador, p50 e p90 por
 * semana. E o numero que o dono entende: "aprovar motorista caiu de 48 s para
 * 22 s". Fonte: `ui_navigation_events` (task_start/task_end, duration_ms).
 */

const ROTULOS: Record<string, string> = {
  criar_pedido: 'Criar pedido',
  aprovar_motorista: 'Aprovar motorista',
  achar_pedido: 'Achar pedido por código',
  responder_alerta: 'Responder alerta crítico',
};

const SEMANAS = 8;

function ms(valor: number | null | undefined): string {
  if (valor === null || valor === undefined || Number.isNaN(Number(valor))) return '—';
  const numero = Number(valor);
  return numero >= 1000 ? `${(numero / 1000).toFixed(1)} s` : `${Math.round(numero)} ms`;
}

function semanaLegivel(semana: string): string {
  const data = new Date(`${semana}T00:00:00`);
  if (Number.isNaN(data.getTime())) return semana;
  return data.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
}

export function TempoPorTarefa() {
  const consulta = useNavegacaoTarefas(SEMANAS);
  const linhas = useMemo(
    () =>
      (consulta.data ?? []).filter(
        (linha): linha is NavegacaoTarefaLinha =>
          typeof linha?.task_id === 'string' && typeof linha?.semana === 'string',
      ),
    [consulta.data],
  );

  return (
    <Card data-testid="tempo-por-tarefa">
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <Timer aria-hidden="true" className="h-4 w-4" />
          Tempo por tarefa (p50 / p90)
        </CardTitle>
      </CardHeader>
      <CardContent>
        <QueryState
          isLoading={consulta.isLoading}
          isError={Boolean(consulta.error)}
          error={consulta.error ?? undefined}
          isEmpty={linhas.length === 0}
          onRetry={() => void consulta.refetch()}
          errorText="Não foi possível carregar o tempo por tarefa."
          emptyText="Nenhuma tarefa concluída nas últimas semanas."
        >
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <caption className="sr-only">Tempo das tarefas-chave por semana</caption>
              <thead>
                <tr className="text-left text-xs text-muted-foreground border-b border-border">
                  <th scope="col" className="py-2 pr-3 font-medium">Tarefa</th>
                  <th scope="col" className="py-2 px-3 font-medium">Semana</th>
                  <th scope="col" className="py-2 px-3 font-medium text-right">Amostras</th>
                  <th scope="col" className="py-2 px-3 font-medium text-right">p50</th>
                  <th scope="col" className="py-2 pl-3 font-medium text-right">p90</th>
                </tr>
              </thead>
              <tbody>
                {linhas.map((linha, indice) => (
                  <tr key={`${linha.task_id}-${linha.semana}-${indice}`} className="border-b border-border/40 last:border-0">
                    <td className="py-2 pr-3">{ROTULOS[linha.task_id] ?? linha.task_id}</td>
                    <td className="py-2 px-3 text-muted-foreground">{semanaLegivel(linha.semana)}</td>
                    <td className="py-2 px-3 text-right">{linha.amostras}</td>
                    <td className="py-2 px-3 text-right">{ms(linha.p50)}</td>
                    <td className="py-2 pl-3 text-right">{ms(linha.p90)}</td>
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