import { useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { QueryState } from '@/components/ui/query-state';
import {
  useNavegacaoExperimentos,
  type NavegacaoExperimento,
} from '@/hooks/useNavegacaoExperimentos';
import { Layers } from 'lucide-react';

/**
 * Etapas 178/179/180: experimentos de navegacao comparados por braco.
 *
 * O braco de cada usuario e estavel (hash do user_id, ~50/50), entao a coluna
 * "usuarios" de cada variante deve ficar proxima da metade do total. As
 * metricas vem `navegacao_experimentos` (janela em dias, papel admin).
 */

const NOME_DO_EXPERIMENTO: Record<string, string> = {
  'back-button-label': 'Rótulo do Voltar (A = seta só · B = seta + texto)',
  'fab-mobile': 'FAB mobile (A = com FAB · B = sem FAB)',
};

const NOME_DA_VARIANTE: Record<string, string> = {
  icone: 'A · seta só',
  'icone+texto': 'B · seta + texto',
  com: 'A · com FAB',
  sem: 'B · sem FAB',
};

function inteiro(valor: number | string | null | undefined): number {
  return Number(valor ?? 0);
}

function percentual(parte: number, total: number): string {
  if (total <= 0) return '—';
  return `${((parte / total) * 100).toFixed(1)}%`;
}

function porSessao(quantidade: number, sessoes: number): string {
  if (sessoes <= 0) return '—';
  return (quantidade / sessoes).toFixed(2);
}

export function ExperimentosDeNavegacao({ horas }: { horas: number }) {
  const dias = Math.max(1, Math.round(horas / 24));
  const consulta = useNavegacaoExperimentos(dias);

  const linhas = useMemo(
    () =>
      (consulta.data ?? []).filter(
        (linha): linha is NavegacaoExperimento =>
          typeof linha?.experimento === 'string' && typeof linha?.variante === 'string',
      ),
    [consulta.data],
  );

  return (
    <Card data-testid="experimentos-de-navegacao">
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <Layers aria-hidden="true" className="h-4 w-4" />
          Experimentos A/B de navegação
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <QueryState
          isLoading={consulta.isLoading}
          isError={Boolean(consulta.error)}
          error={consulta.error ?? undefined}
          isEmpty={linhas.length === 0}
          onRetry={() => void consulta.refetch()}
          errorText="Não foi possível carregar os experimentos de navegação."
          emptyText="Sem dados dos experimentos no período."
        >
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <caption className="sr-only">
                Comparação dos braços dos experimentos na janela de {dias} {dias === 1 ? 'dia' : 'dias'}
              </caption>
              <thead>
                <tr className="text-left text-xs text-muted-foreground border-b border-border">
                  <th scope="col" className="py-2 pr-3 font-medium">Experimento</th>
                  <th scope="col" className="py-2 pr-3 font-medium">Variante</th>
                  <th scope="col" className="py-2 px-3 font-medium text-right">Usuários</th>
                  <th scope="col" className="py-2 px-3 font-medium text-right">Sessões</th>
                  <th scope="col" className="py-2 px-3 font-medium text-right">Cliques no Voltar</th>
                  <th scope="col" className="py-2 px-3 font-medium text-right">Cliques no FAB</th>
                  <th scope="col" className="py-2 px-3 font-medium text-right">Tarefas concluídas</th>
                  <th scope="col" className="py-2 px-3 font-medium text-right">Voltar do navegador</th>
                  <th scope="col" className="py-2 px-3 font-medium text-right">Rage clicks</th>
                  <th scope="col" className="py-2 pl-3 font-medium text-right">Cliques no canto inferior</th>
                </tr>
              </thead>
              <tbody>
                {linhas.map((linha) => (
                  <tr
                    key={`${linha.experimento}:${linha.variante}`}
                    data-experimento={linha.experimento}
                    data-variante={linha.variante}
                    className="border-b border-border/40 last:border-0"
                  >
                    <td className="py-2 pr-3 text-xs">
                      {NOME_DO_EXPERIMENTO[linha.experimento] ?? linha.experimento}
                    </td>
                    <td className="py-2 pr-3 text-xs font-medium">
                      {NOME_DA_VARIANTE[linha.variante] ?? linha.variante}
                    </td>
                    <td className="py-2 px-3 text-right">{inteiro(linha.usuarios)}</td>
                    <td className="py-2 px-3 text-right">{inteiro(linha.sessoes)}</td>
                    <td className="py-2 px-3 text-right">
                      {inteiro(linha.cliques_no_voltar)}
                      <span className="ml-1 text-xs text-muted-foreground">
                        ({porSessao(inteiro(linha.cliques_no_voltar), inteiro(linha.sessoes))}/sessão)
                      </span>
                    </td>
                    <td className="py-2 px-3 text-right">
                      {inteiro(linha.cliques_no_fab)}
                      <span className="ml-1 text-xs text-muted-foreground">
                        ({percentual(inteiro(linha.usuarios_com_fab), inteiro(linha.usuarios))} dos usuários)
                      </span>
                    </td>
                    <td className="py-2 px-3 text-right">{inteiro(linha.tarefas_concluidas)}</td>
                    <td className="py-2 px-3 text-right">{inteiro(linha.voltar_do_navegador)}</td>
                    <td
                      className={`py-2 px-3 text-right ${
                        inteiro(linha.rage_clicks) > 0 ? 'text-destructive font-medium' : ''
                      }`}
                    >
                      {inteiro(linha.rage_clicks)}
                    </td>
                    <td className="py-2 pl-3 text-right">{inteiro(linha.cliques_canto_inferior)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-muted-foreground">
            Atribuição estável por usuário (hash do id, ~50/50). A flag <code>nav-ab</code> desligada
            devolve todos ao comportamento A. Cliques no canto inferior usam a amostra de 5% do heatmap.
          </p>
        </QueryState>
      </CardContent>
    </Card>
  );
}
