import { useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { QueryState } from '@/components/ui/query-state';
import {
  useNavegacaoProfundidadeLargura,
  type NavegacaoProfundidadePapel,
} from '@/hooks/useNavegacaoProfundidadeLargura';
import { useNavegacaoRotasSemVisita } from '@/hooks/useNavegacaoRotasSemVisita';
import { routeConfig } from '@/routes/route-config';
import { Layers } from 'lucide-react';

/**
 * Etapa 173 (KPI 6): profundidade e largura da navegacao.
 *
 * - Profundidade: quantas telas o operador abre por sessao (media, p50, p90),
 *   separado por papel.
 * - Largura: quantas rotas distintas cada papel usa.
 * - Rotas sem visita: quais telas do route-config nao receberam nenhuma
 *   visita na janela (30 dias mostra o relatorio mensal da etapa).
 */

const ROTULOS_PAPEL: Record<string, string> = {
  admin: 'Admin',
  manager: 'Gestor',
  operator: 'Operador',
  viewer: 'Visualizador',
  sem_papel: 'Sem papel',
};

const ROTAS_DO_APP = routeConfig.map((rota) => rota.path);
const ROTA_POR_PATH = new Map(routeConfig.map((rota) => [rota.path, rota]));

function numero(valor: number | string | null | undefined): number {
  return Number(valor ?? 0);
}

function decimal(valor: number | string | null | undefined): string {
  if (valor === null || valor === undefined) return '—';
  const n = Number(valor);
  if (Number.isNaN(n)) return '—';
  return n.toFixed(1);
}

export function AlcanceDaNavegacao({ horas }: { horas: number }) {
  const dias = Math.max(1, Math.round(horas / 24));
  const consulta = useNavegacaoProfundidadeLargura(dias);
  const semVisita = useNavegacaoRotasSemVisita(ROTAS_DO_APP, dias);
  const linhas = useMemo(
    () =>
      (consulta.data ?? []).filter(
        (linha): linha is NavegacaoProfundidadePapel => typeof linha?.papel === 'string',
      ),
    [consulta.data],
  );
  const rotasSemVisita = useMemo(
    () => (semVisita.data ?? []).filter((linha) => typeof linha?.rota === 'string'),
    [semVisita.data],
  );

  return (
    <Card data-testid="alcance-da-navegacao">
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <Layers aria-hidden="true" className="h-4 w-4" />
          Alcance da navegação (por papel)
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        <QueryState
          isLoading={consulta.isLoading}
          isError={Boolean(consulta.error)}
          error={consulta.error ?? undefined}
          isEmpty={linhas.length === 0}
          onRetry={() => void consulta.refetch()}
          errorText="Não foi possível carregar a profundidade da navegação."
          emptyText="Nenhuma navegação registrada no período."
        >
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <caption className="sr-only">Telas por sessão e rotas distintas por papel</caption>
              <thead>
                <tr className="text-left text-xs text-muted-foreground border-b border-border">
                  <th scope="col" className="py-2 pr-3 font-medium">Papel</th>
                  <th scope="col" className="py-2 px-3 font-medium text-right">Sessões</th>
                  <th scope="col" className="py-2 px-3 font-medium text-right">Rotas distintas</th>
                  <th scope="col" className="py-2 px-3 font-medium text-right">Telas por sessão (média)</th>
                  <th scope="col" className="py-2 px-3 font-medium text-right">p50</th>
                  <th scope="col" className="py-2 pl-3 font-medium text-right">p90</th>
                </tr>
              </thead>
              <tbody>
                {linhas.map((linha) => (
                  <tr key={linha.papel} className="border-b border-border/40 last:border-0">
                    <td className="py-2 pr-3">{ROTULOS_PAPEL[linha.papel] ?? linha.papel}</td>
                    <td className="py-2 px-3 text-right">{numero(linha.sessoes)}</td>
                    <td className="py-2 px-3 text-right">{numero(linha.rotas_distintas)}</td>
                    <td className="py-2 px-3 text-right">{decimal(linha.profundidade_media)}</td>
                    <td className="py-2 px-3 text-right">{decimal(linha.profundidade_p50)}</td>
                    <td className="py-2 pl-3 text-right text-muted-foreground">{decimal(linha.profundidade_p90)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </QueryState>

        <div className="space-y-2">
          <div className="flex items-baseline justify-between gap-2 flex-wrap">
            <h4 className="text-sm font-medium">Rotas sem visita na janela</h4>
            <p className="text-xs text-muted-foreground">
              {rotasSemVisita.length} de {ROTAS_DO_APP.length} rotas sem visita em {dias}{' '}
              {dias === 1 ? 'dia' : 'dias'}
            </p>
          </div>
          <QueryState
            isLoading={semVisita.isLoading}
            isError={Boolean(semVisita.error)}
            error={semVisita.error ?? undefined}
            isEmpty={rotasSemVisita.length === 0}
            onRetry={() => void semVisita.refetch()}
            errorText="Não foi possível carregar as rotas sem visita."
            emptyText="Todas as rotas do app foram visitadas no período."
          >
            <ul className="max-h-64 overflow-y-auto divide-y divide-border/40 text-sm">
              {rotasSemVisita.map(({ rota }) => {
                const config = ROTA_POR_PATH.get(rota);
                return (
                  <li key={rota} className="py-1.5 flex items-center justify-between gap-2">
                    <span>{config?.label ?? rota}</span>
                    <span className="font-mono text-xs text-muted-foreground">
                      {rota}
                      {config && !config.menu ? ' · fora do menu' : ''}
                    </span>
                  </li>
                );
              })}
            </ul>
          </QueryState>
        </div>
      </CardContent>
    </Card>
  );
}
