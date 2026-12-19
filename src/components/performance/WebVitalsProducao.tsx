import { useState } from 'react';
import { useWebVitalsSummary, type WebVitalResumo } from '@/hooks/useWebVitalsSummary';
import { thresholds, type MetricName } from '@/utils/webVitals';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Activity, AlertTriangle, RefreshCw, Users } from 'lucide-react';
import { cn } from '@/lib/utils';

const JANELAS = [
  { valor: '1', label: 'Última hora' },
  { valor: '24', label: 'Últimas 24 horas' },
  { valor: '168', label: 'Últimos 7 dias' },
  { valor: '720', label: 'Últimos 30 dias' },
] as const;

const METRICAS: { nome: MetricName; label: string; unidade: string }[] = [
  { nome: 'LCP', label: 'Largest Contentful Paint', unidade: 'ms' },
  { nome: 'INP', label: 'Interaction to Next Paint', unidade: 'ms' },
  { nome: 'CLS', label: 'Cumulative Layout Shift', unidade: '' },
  { nome: 'FCP', label: 'First Contentful Paint', unidade: 'ms' },
  { nome: 'TTFB', label: 'Time to First Byte', unidade: 'ms' },
];

/** Mesma escala do painel da sessao (`utils/webVitals.ts`). */
function classificar(nome: MetricName, p75: number): 'good' | 'needs-improvement' | 'poor' {
  const limiar = thresholds[nome];
  if (!limiar) return 'good';
  if (p75 <= limiar.good) return 'good';
  if (p75 <= limiar.needsImprovement) return 'needs-improvement';
  return 'poor';
}

function formatar(nome: MetricName, valor: number): string {
  return nome === 'CLS' ? valor.toFixed(3) : `${Math.round(valor)}ms`;
}

function CorDoRating(rating: 'good' | 'needs-improvement' | 'poor') {
  switch (rating) {
    case 'good': return 'bg-success/10 border-success/20 text-success';
    case 'needs-improvement': return 'bg-warning/10 border-warning/20 text-warning';
    default: return 'bg-destructive/10 border-destructive/20 text-destructive';
  }
}

function TextoDoRating(rating: 'good' | 'needs-improvement' | 'poor') {
  switch (rating) {
    case 'good': return 'Bom';
    case 'needs-improvement': return 'A melhorar';
    default: return 'Ruim';
  }
}

export function WebVitalsProducao() {
  const [janela, setJanela] = useState<string>('24');
  const { data, isLoading, isError, error, refetch, isFetching } = useWebVitalsSummary(Number(janela));

  const porMetrica = new Map((data ?? []).map((linha) => [linha.metric, linha]));
  const totalAmostras = (data ?? []).reduce((soma, linha) => soma + Number(linha.samples), 0);

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="text-lg flex items-center gap-2">
            <Activity aria-hidden="true" className="h-5 w-5 text-primary" />
            Produção (todos os usuários)
          </CardTitle>
          <CardDescription>
            p75 de cada métrica reportada pelos navegadores reais. Esta é a visão que importa para o cliente:
            a sessão acima mostra apenas a sua própria navegação.
          </CardDescription>
        </div>
        <div className="flex items-center gap-2">
          <Select value={janela} onValueChange={setJanela}>
            <SelectTrigger className="w-[170px]" aria-label="Período do histórico de produção">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {JANELAS.map((opcao) => (
                <SelectItem key={opcao.valor} value={opcao.valor}>
                  {opcao.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
            <RefreshCw aria-hidden="true" className={cn('h-4 w-4 mr-2', isFetching && 'animate-spin')} />
            Atualizar
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {isLoading && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {METRICAS.slice(0, 3).map((metrica) => (
              <div key={metrica.nome} className="h-28 rounded-lg border bg-muted/40 animate-pulse" />
            ))}
          </div>
        )}

        {isError && (
          <div className="flex items-start gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4">
            <AlertTriangle aria-hidden="true" className="h-5 w-5 text-destructive mt-0.5" />
            <div className="space-y-1">
              <p className="text-sm font-medium">Não foi possível carregar o histórico de produção</p>
              <p className="text-sm text-muted-foreground">
                {(error as Error)?.message || 'Erro desconhecido ao consultar as métricas.'}
              </p>
            </div>
          </div>
        )}

        {!isLoading && !isError && totalAmostras === 0 && (
          <div className="flex items-start gap-3 rounded-lg border bg-muted/30 p-4">
            <Users aria-hidden="true" className="h-5 w-5 text-muted-foreground mt-0.5" />
            <div className="space-y-1">
              <p className="text-sm font-medium">Nenhuma métrica reportada neste período</p>
              <p className="text-sm text-muted-foreground">
                Os dados chegam quando alguém abre o sistema em produção. Se o período está vazio há dias,
                confira a edge <code>web-vitals</code> na aba Logs do Supabase.
              </p>
            </div>
          </div>
        )}

        {!isLoading && !isError && totalAmostras > 0 && (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {METRICAS.map((metrica) => {
                const linha: WebVitalResumo | undefined = porMetrica.get(metrica.nome);
                if (!linha) {
                  return (
                    <div key={metrica.nome} className="rounded-lg border border-dashed p-4">
                      <p className="text-sm font-medium">{metrica.nome}</p>
                      <p className="text-xs text-muted-foreground">Sem amostras no período</p>
                    </div>
                  );
                }
                const p75 = Number(linha.p75);
                const rating = classificar(metrica.nome, p75);
                const amostras = Number(linha.samples);
                const foraDoBom = Number(linha.fora_do_bom);
                return (
                  <div key={metrica.nome} className={cn('rounded-lg border p-4 space-y-2', CorDoRating(rating))}>
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium">{metrica.nome}</p>
                        <p className="text-xs text-muted-foreground">{metrica.label}</p>
                      </div>
                      <Badge variant="outline" className="border-current">
                        {TextoDoRating(rating)}
                      </Badge>
                    </div>
                    <p className="text-2xl font-bold">{formatar(metrica.nome, p75)}</p>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      <span>p75</span>
                      <span>·</span>
                      <span>{formatar(metrica.nome, Number(linha.p50))} no p50</span>
                      <span>·</span>
                      <span>{amostras.toLocaleString('pt-BR')} amostras</span>
                      <span>·</span>
                      <span>
                        {foraDoBom.toLocaleString('pt-BR')} fora do bom
                        {amostras > 0 ? ` (${((foraDoBom / amostras) * 100).toFixed(1)}%)` : ''}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

          </>
        )}
      </CardContent>
    </Card>
  );
}
