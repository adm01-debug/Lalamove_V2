import { useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { QueryState } from '@/components/ui/query-state';
import { useNavegacaoVisaoGeral, type NavegacaoVisaoGeral } from '@/hooks/useNavegacaoVisaoGeral';
import { Compass, Route } from 'lucide-react';
import { TempoPorTarefa } from '@/components/admin/telemetry/TempoPorTarefa';
import { FunilDoWizard } from '@/components/admin/telemetry/FunilDoWizard';
import { AlcanceDaNavegacao } from '@/components/admin/telemetry/AlcanceDaNavegacao';
import { MapaDeCalorDosCliques } from '@/components/admin/telemetry/MapaDeCalorDosCliques';
import { ExperimentosDeNavegacao } from '@/components/admin/telemetry/ExperimentosDeNavegacao';
import { RegressoesDeNavegacao } from '@/components/admin/telemetry/RegressoesDeNavegacao';

/**
 * Etapa 174 (UX-174): aba "Navegacao" de /telemetria.
 *
 * Responde as perguntas que o dono fazia de olho: em qual tela o time trava
 * (mediana de troca alta), onde se usa o Voltar do cabecalho x do navegador
 * (sinal de hierarquia confusa) e onde aparecem becos sem saida e cliques de
 * frustracao. A fonte e `ui_navigation_events` (etapas 165/166).
 */

const JANELAS = [
  { valor: '24', rotulo: '24 horas' },
  { valor: '168', rotulo: '7 dias' },
  { valor: '720', rotulo: '30 dias' },
] as const;

function ms(valor: number | null): string {
  if (valor === null || Number.isNaN(valor)) return '—';
  return valor >= 1000 ? `${(valor / 1000).toFixed(1)} s` : `${Math.round(valor)} ms`;
}

interface LinhaProps {
  rotulo: string;
  valor: string;
  alerta?: boolean;
}

function Indicador({ rotulo, valor, alerta }: LinhaProps) {
  return (
    <div className="p-3 rounded-lg border border-border/50 bg-muted/30">
      <p className={`text-xl font-bold ${alerta ? 'text-destructive' : ''}`}>{valor}</p>
      <p className="text-xs text-muted-foreground">{rotulo}</p>
    </div>
  );
}

function totais(linhas: NavegacaoVisaoGeral[]) {
  return linhas.reduce(
    (acc, linha) => ({
      visitas: acc.visitas + Number(linha.visitas ?? 0),
      voltarApp: acc.voltarApp + Number(linha.voltar_app ?? 0),
      voltarNavegador: acc.voltarNavegador + Number(linha.voltar_navegador ?? 0),
      becos: acc.becos + Number(linha.becos_sem_saida ?? 0),
      frustracao: acc.frustracao + Number(linha.cliques_de_frustracao ?? 0),
    }),
    { visitas: 0, voltarApp: 0, voltarNavegador: 0, becos: 0, frustracao: 0 },
  );
}

export function NavegacaoTelemetria() {
  const [horas, setHoras] = useState<string>('24');
  const consulta = useNavegacaoVisaoGeral(Number(horas));
  const linhas = useMemo(() => consulta.data ?? [], [consulta.data]);
  const resumo = totais(linhas);

  return (
    <div className="space-y-4" data-testid="navegacao-telemetria">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h3 className="text-lg font-semibold">Navegação</h3>
          <p className="text-sm text-muted-foreground">
            Onde o time trava entre as telas e como chega em cada uma
          </p>
        </div>
        <Select value={horas} onValueChange={setHoras}>
          <SelectTrigger className="w-40" aria-label="Janela de tempo da navegação">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {JANELAS.map((janela) => (
              <SelectItem key={janela.valor} value={janela.valor}>
                {janela.rotulo}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <QueryState
        isLoading={consulta.isLoading}
        isError={Boolean(consulta.error)}
        error={consulta.error ?? undefined}
        isEmpty={linhas.length === 0}
        onRetry={() => void consulta.refetch()}
        errorText="Não foi possível carregar a navegação."
        emptyText="Nenhuma navegação registrada no período."
      >
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          <Indicador rotulo="Telas abertas" valor={String(resumo.visitas)} />
          <Indicador rotulo="Voltar do app" valor={String(resumo.voltarApp)} />
          <Indicador rotulo="Voltar do navegador" valor={String(resumo.voltarNavegador)} />
          <Indicador rotulo="Becos sem saída" valor={String(resumo.becos)} alerta={resumo.becos > 0} />
          <Indicador
            rotulo="Cliques de frustração"
            valor={String(resumo.frustracao)}
            alerta={resumo.frustracao > 0}
          />
        </div>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Route aria-hidden="true" className="h-4 w-4" />
              Por tela de destino
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <caption className="sr-only">Métricas de navegação por tela</caption>
                <thead>
                  <tr className="text-left text-xs text-muted-foreground border-b border-border">
                    <th scope="col" className="py-2 pr-3 font-medium">Tela</th>
                    <th scope="col" className="py-2 px-3 font-medium text-right">Visitas</th>
                    <th scope="col" className="py-2 px-3 font-medium text-right">Voltar do app</th>
                    <th scope="col" className="py-2 px-3 font-medium text-right">Voltar do navegador</th>
                    <th scope="col" className="py-2 px-3 font-medium text-right">Sem saída</th>
                    <th scope="col" className="py-2 px-3 font-medium text-right">Frustração</th>
                    <th scope="col" className="py-2 pl-3 font-medium text-right">Troca (mediana)</th>
                  </tr>
                </thead>
                <tbody>
                  {linhas.map((linha) => (
                    <tr key={linha.to_path} className="border-b border-border/40 last:border-0">
                      <td className="py-2 pr-3 font-mono text-xs">
                        {linha.to_path}
                        {linha.rota_nova ? (
                          <span className="ml-2 rounded bg-info/10 px-1.5 py-0.5 font-sans text-[10px] font-medium text-info">
                            nova
                          </span>
                        ) : null}
                      </td>
                      <td className="py-2 px-3 text-right">{linha.visitas}</td>
                      <td className="py-2 px-3 text-right">{linha.voltar_app}</td>
                      <td className="py-2 px-3 text-right">{linha.voltar_navegador}</td>
                      <td className={`py-2 px-3 text-right ${Number(linha.becos_sem_saida) > 0 ? 'text-destructive font-medium' : ''}`}>
                        {linha.becos_sem_saida}
                      </td>
                      <td className={`py-2 px-3 text-right ${Number(linha.cliques_de_frustracao) > 0 ? 'text-destructive font-medium' : ''}`}>
                        {linha.cliques_de_frustracao}
                      </td>
                      <td className="py-2 pl-3 text-right text-muted-foreground">{ms(linha.ms_mediana_troca)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              Sem saída = ficou 3 s ou mais na tela sem clicar em nada e saiu pelo Voltar do navegador.
              Nova = tela nunca visitada antes da janela.
            </p>
          </CardContent>
        </Card>
      </QueryState>

      <FunilDoWizard horas={Number(horas)} />

      <AlcanceDaNavegacao horas={Number(horas)} />

      <MapaDeCalorDosCliques horas={Number(horas)} />

      <ExperimentosDeNavegacao horas={Number(horas)} />

      <RegressoesDeNavegacao horas={Number(horas)} />

      <TempoPorTarefa />

      <p className="text-xs text-muted-foreground flex items-center gap-1.5">
        <Compass aria-hidden="true" className="h-3.5 w-3.5" />
        Tempo de troca mede o intervalo entre abrir uma tela e abrir a próxima.
      </p>
    </div>
  );
}
