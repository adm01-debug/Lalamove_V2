import { useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { QueryState } from '@/components/ui/query-state';
import { useNavegacaoWizardFunil, type NavegacaoWizardLinha } from '@/hooks/useNavegacaoWizardFunil';
import { Filter } from 'lucide-react';

/**
 * Etapa 171 (KPI 4): em que passo do novo pedido o operador para.
 * Mostra, por passo do wizard, quantas sessoes passaram por ele, quantas
 * concluiram o pedido e quantas fecharam ali (wizard_abandon). Fonte:
 * `ui_navigation_events` (wizard_step/wizard_abandon + task_end criar_pedido).
 */

/** Passos como aparecem no controle (`Step` de newOrder/tipos.ts). */
const ROTULOS: Record<string, string> = {
  form: 'Dados',
  quoting: 'Cotação',
  quoted: 'Cotação (resultado)',
  creating: 'Pedido',
  done: 'Concluído',
};

function numero(valor: number | string | null | undefined): number {
  return Number(valor ?? 0);
}

function percentual(parte: number, total: number): string {
  if (total <= 0) return '—';
  return `${Math.round((parte / total) * 100)}%`;
}

export function FunilDoWizard({ horas }: { horas: number }) {
  const consulta = useNavegacaoWizardFunil(horas);
  const linhas = useMemo(
    () => (consulta.data ?? []).filter((linha): linha is NavegacaoWizardLinha => typeof linha?.passo === 'string'),
    [consulta.data],
  );
  return (
    <Card data-testid="funil-do-wizard">
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <Filter aria-hidden="true" className="h-4 w-4" />
          Funil do novo pedido (por passo)
        </CardTitle>
      </CardHeader>
      <CardContent>
        <QueryState
          isLoading={consulta.isLoading}
          isError={Boolean(consulta.error)}
          error={consulta.error ?? undefined}
          isEmpty={linhas.length === 0}
          onRetry={() => void consulta.refetch()}
          errorText="Não foi possível carregar o funil do novo pedido."
          emptyText="Nenhum passo do novo pedido registrado no período."
        >
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <caption className="sr-only">Funil do novo pedido por passo do wizard</caption>
              <thead>
                <tr className="text-left text-xs text-muted-foreground border-b border-border">
                  <th scope="col" className="py-2 pr-3 font-medium">Passo</th>
                  <th scope="col" className="py-2 px-3 font-medium text-right">Passaram</th>
                  <th scope="col" className="py-2 px-3 font-medium text-right">Concluíram</th>
                  <th scope="col" className="py-2 px-3 font-medium text-right">Fecharam ali</th>
                  <th scope="col" className="py-2 pl-3 font-medium text-right">Abandono</th>
                </tr>
              </thead>
              <tbody>
                {linhas.map((linha) => {
                  const abandonaram = numero(linha.abandonaram);
                  const iniciaram = numero(linha.iniciaram);
                  return (
                    <tr key={linha.passo} className="border-b border-border/40 last:border-0">
                      <td className="py-2 pr-3">{ROTULOS[linha.passo] ?? linha.passo}</td>
                      <td className="py-2 px-3 text-right">{iniciaram}</td>
                      <td className="py-2 px-3 text-right">{numero(linha.concluiram)}</td>
                      <td className={`py-2 px-3 text-right ${abandonaram > 0 ? 'text-destructive font-medium' : ''}`}>
                        {abandonaram}
                      </td>
                      <td className="py-2 pl-3 text-right text-muted-foreground">{percentual(abandonaram, iniciaram)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </QueryState>
      </CardContent>
    </Card>
  );
}
