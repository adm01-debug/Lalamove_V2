import { useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { QueryState } from '@/components/ui/query-state';
import {
  useNavegacaoHeatmapCliques,
  type NavegacaoCelulaDeClique,
} from '@/hooks/useNavegacaoHeatmapCliques';
import { routeConfig } from '@/routes/route-config';
import { MousePointerClick } from 'lucide-react';

/**
 * Etapa 176 (UX-176): heatmap de cliques proprio, sem provedor externo.
 *
 * A amostra sai do app: 5% das sessoes mandam `click_grid` com a celula da
 * grade 20x20 do viewport. Aqui a grade e desenhada para as 5 rotas mais
 * clicadas, separada por bucket de viewport (mobile/tablet/desktop).
 */

const GRADE = 20;
const TOP_ROTAS = 5;
const BUCKETS = ['mobile', 'tablet', 'desktop'] as const;

const ROTULO_POR_PATH = new Map(routeConfig.map((rota) => [rota.path, rota.label]));

function inteiro(valor: number | string | null | undefined): number {
  return Number(valor ?? 0);
}

export function MapaDeCalorDosCliques({ horas }: { horas: number }) {
  const dias = Math.max(1, Math.round(horas / 24));
  const consulta = useNavegacaoHeatmapCliques(dias);
  const [rotaEscolhida, setRotaEscolhida] = useState<string | null>(null);
  const [bucketEscolhido, setBucketEscolhido] = useState<string | null>(null);

  const linhas = useMemo(
    () =>
      (consulta.data ?? []).filter(
        (linha): linha is NavegacaoCelulaDeClique =>
          typeof linha?.rota === 'string' &&
          typeof linha?.celula === 'string' &&
          typeof linha?.viewport === 'string',
      ),
    [consulta.data],
  );

  const totalPorRota = useMemo(() => {
    const totais = new Map<string, number>();
    for (const linha of linhas) {
      totais.set(linha.rota, (totais.get(linha.rota) ?? 0) + inteiro(linha.cliques));
    }
    return totais;
  }, [linhas]);

  const rotas = useMemo(
    () =>
      [...totalPorRota.entries()]
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
        .slice(0, TOP_ROTAS)
        .map(([rota]) => rota),
    [totalPorRota],
  );

  const rotaAtiva = rotaEscolhida && rotas.includes(rotaEscolhida) ? rotaEscolhida : (rotas[0] ?? null);

  const linhasDaRota = useMemo(
    () => (rotaAtiva ? linhas.filter((linha) => linha.rota === rotaAtiva) : []),
    [linhas, rotaAtiva],
  );

  const bucketsDaRota = useMemo(() => {
    const presentes = new Set(linhasDaRota.map((linha) => linha.viewport));
    const ordenados = BUCKETS.filter((bucket) => presentes.has(bucket));
    return [...ordenados, ...[...presentes].filter((bucket) => !BUCKETS.includes(bucket as (typeof BUCKETS)[number])).sort()];
  }, [linhasDaRota]);

  const bucketAtivo =
    bucketEscolhido && bucketsDaRota.includes(bucketEscolhido) ? bucketEscolhido : (bucketsDaRota[0] ?? null);

  const grade = useMemo(() => {
    const celulas = new Map<string, number>();
    if (!bucketAtivo) return { celulas, maximo: 0, total: 0 };
    let maximo = 0;
    let total = 0;
    for (const linha of linhasDaRota) {
      if (linha.viewport !== bucketAtivo) continue;
      const n = inteiro(linha.cliques);
      celulas.set(linha.celula, (celulas.get(linha.celula) ?? 0) + n);
      maximo = Math.max(maximo, celulas.get(linha.celula) ?? 0);
      total += n;
    }
    return { celulas, maximo, total };
  }, [linhasDaRota, bucketAtivo]);

  return (
    <Card data-testid="mapa-de-calor">
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <MousePointerClick aria-hidden="true" className="h-4 w-4" />
          Mapa de calor dos cliques (amostra de 5%)
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <QueryState
          isLoading={consulta.isLoading}
          isError={Boolean(consulta.error)}
          error={consulta.error ?? undefined}
          isEmpty={linhas.length === 0}
          onRetry={() => void consulta.refetch()}
          errorText="Não foi possível carregar o mapa de calor dos cliques."
          emptyText="Sem cliques amostrados no período (a amostra cobre 5% das sessões)."
        >
          {rotaAtiva && (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-2" role="tablist" aria-label="Rotas mais clicadas">
                {rotas.map((rota) => (
                  <button
                    key={rota}
                    type="button"
                    role="tab"
                    aria-selected={rota === rotaAtiva}
                    onClick={() => setRotaEscolhida(rota)}
                    className={`rounded-md border px-2 py-1 text-xs ${
                      rota === rotaAtiva ? 'border-primary bg-primary/10 font-medium' : 'border-border'
                    }`}
                  >
                    {ROTULO_POR_PATH.get(rota) ?? rota}
                  </button>
                ))}
              </div>
              <div className="flex items-baseline justify-between gap-2 flex-wrap">
                <div className="flex flex-wrap gap-2" role="tablist" aria-label="Dispositivo">
                  {bucketsDaRota.map((bucket) => (
                    <button
                      key={bucket}
                      type="button"
                      role="tab"
                      aria-selected={bucket === bucketAtivo}
                      onClick={() => setBucketEscolhido(bucket)}
                      className={`rounded-md border px-2 py-1 text-xs ${
                        bucket === bucketAtivo ? 'border-primary bg-primary/10 font-medium' : 'border-border'
                      }`}
                    >
                      {bucket}
                    </button>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground">
                  {grade.total} {grade.total === 1 ? 'clique' : 'cliques'} em {rotaAtiva} · {bucketAtivo} ·{' '}
                  {dias} {dias === 1 ? 'dia' : 'dias'}
                </p>
              </div>
              <div
                role="img"
                aria-label={`Mapa de calor dos cliques em ${rotaAtiva} no viewport ${bucketAtivo}: grade de ${GRADE} por ${GRADE} células`}
                className="grid w-full max-w-[420px] aspect-square gap-px rounded-md border border-border bg-border/40 p-px"
                style={{ gridTemplateColumns: `repeat(${GRADE}, minmax(0, 1fr))` }}
              >
                {Array.from({ length: GRADE * GRADE }, (_, indice) => {
                  const x = indice % GRADE;
                  const y = Math.floor(indice / GRADE);
                  const chave = `${x},${y}`;
                  const cliques = grade.celulas.get(chave) ?? 0;
                  const intensidade = grade.maximo > 0 ? cliques / grade.maximo : 0;
                  return (
                    <div
                      key={chave}
                      data-celula={chave}
                      data-cliques={cliques}
                      title={`Coluna ${x + 1}, linha ${y + 1}: ${cliques} ${cliques === 1 ? 'clique' : 'cliques'}`}
                      className="rounded-[1px] bg-muted"
                      style={
                        cliques > 0
                          ? { backgroundColor: `hsl(var(--primary) / ${(0.2 + intensidade * 0.8).toFixed(2)})` }
                          : undefined
                      }
                    />
                  );
                })}
              </div>
            </div>
          )}
        </QueryState>
      </CardContent>
    </Card>
  );
}
