import { Download, DollarSign, TrendingUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useGeoPriceList, useGeoUsageMonth } from '@/hooks/useGeoAdmin';
import type { GeoFunction } from '@/hooks/useGeoAdmin';
import { FUNCTION_LABEL, fmtMoney, providerLabel } from './constantes';

export interface UsageByFunctionRow {
  function: string;
  label: string;
  mapbox: number;
  google: number;
  quota: number;
  cost: number;
}

interface GeoUsageCardsProps {
  priceList: ReturnType<typeof useGeoPriceList>;
  usage: ReturnType<typeof useGeoUsageMonth>;
  usageByFunction: UsageByFunctionRow[];
  exportUsageCsv: () => void;
}

/** Tabela de preços/franquia, uso lado a lado dos provedores e detalhe do mês. */
export function GeoUsageCards({ priceList, usage, usageByFunction, exportUsageCsv }: GeoUsageCardsProps) {
  return (
    <>
            <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <DollarSign aria-hidden="true" className="w-4 h-4" /> Tabela de preços e franquia gratuita
          </CardTitle>
          <CardDescription>
            Cada linha é um item cobrado pelo provedor. A franquia é mensal e gratuita até o limite.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {priceList.isLoading ? (
            <Skeleton className="h-40 w-full" />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Provedor</TableHead>
                  <TableHead>Item</TableHead>
                  <TableHead className="text-right">Grátis/mês</TableHead>
                  <TableHead className="text-right">US$ / 1.000</TableHead>
                  <TableHead>Observação</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(priceList.data ?? []).map((row) => (
                  <TableRow key={`${row.provider}-${row.sku}`}>
                    <TableCell>{providerLabel(row.provider)}</TableCell>
                    <TableCell className="font-mono text-xs">{row.sku}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {row.free_quota_month ? row.free_quota_month.toLocaleString('pt-BR') : '—'}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{Number(row.unit_cost_per_1000).toFixed(4)}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{row.note ?? '—'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

            <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg">
              <TrendingUp aria-hidden="true" className="w-4 h-4" /> Uso lado a lado: Google × Mapbox
            </CardTitle>
            <CardDescription>
              Chamadas do mês por função, com a franquia gratuita do item e o custo estimado.
            </CardDescription>
          </div>
          <Button size="sm" variant="outline" onClick={exportUsageCsv} disabled={usageByFunction.length === 0}>
            <Download aria-hidden="true" className="w-3.5 h-3.5 mr-1" /> Exportar CSV
          </Button>
        </CardHeader>
        <CardContent>
          {usage.isLoading ? (
            <Skeleton className="h-64 w-full" />
          ) : usageByFunction.length === 0 ? (
            <p className="text-sm text-muted-foreground py-8 text-center">
              Nenhuma chamada registrada neste mês — o gráfico aparece no primeiro uso real do mapa ou do endereço.
            </p>
          ) : (
            <div className="space-y-4">
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={usageByFunction} margin={{ top: 4, right: 8, left: 0, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="label" tick={{ fontSize: 12 }} stroke="hsl(var(--muted-foreground))" interval={0} angle={-15} textAnchor="end" height={60} />
                    <YAxis stroke="hsl(var(--muted-foreground))" tick={{ fontSize: 12 }} />
                    <RechartsTooltip
                      contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))' }}
                      formatter={(value, name) => [Number(value ?? 0).toLocaleString('pt-BR'), String(name)]}
                    />
                    <Legend />
                    <Bar dataKey="mapbox" fill="hsl(var(--primary))" name="Mapbox" radius={[3, 3, 0, 0]} />
                    <Bar dataKey="google" fill="hsl(var(--chart-2, var(--primary)))" name="Google" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Função</TableHead>
                    <TableHead className="text-right">Mapbox</TableHead>
                    <TableHead className="text-right">Google</TableHead>
                    <TableHead className="text-right">Franquia grátis</TableHead>
                    <TableHead className="text-right">% da franquia</TableHead>
                    <TableHead className="text-right">Custo estimado</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {usageByFunction.map((row) => {
                    const total = row.mapbox + row.google;
                    const pct = row.quota > 0 ? (total / row.quota) * 100 : null;
                    return (
                      <TableRow key={row.function}>
                        <TableCell>{row.label}</TableCell>
                        <TableCell className="text-right tabular-nums">{row.mapbox.toLocaleString('pt-BR')}</TableCell>
                        <TableCell className="text-right tabular-nums">{row.google.toLocaleString('pt-BR')}</TableCell>
                        <TableCell className="text-right tabular-nums">
                          {row.quota > 0 ? row.quota.toLocaleString('pt-BR') : '—'}
                        </TableCell>
                        <TableCell
                          className={`text-right tabular-nums ${
                            pct !== null && pct >= 100 ? 'text-destructive font-semibold' : pct !== null && pct >= 80 ? 'text-amber-500' : ''
                          }`}
                        >
                          {pct === null ? '—' : `${pct.toFixed(1)}%`}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">{fmtMoney(row.cost)}</TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

            <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <TrendingUp aria-hidden="true" className="w-4 h-4" /> Consumo do mês corrente
          </CardTitle>
          <CardDescription>
            Soma real de chamadas feitas pelo sistema, por provedor e por item.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {usage.isLoading ? (
            <Skeleton className="h-32 w-full" />
          ) : (usage.data ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground py-4 text-center">Nenhuma chamada registrada neste mês.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Provedor</TableHead>
                  <TableHead>Função</TableHead>
                  <TableHead>Item</TableHead>
                  <TableHead className="text-right">Chamadas</TableHead>
                  <TableHead className="text-right">Custo estimado</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(usage.data ?? []).map((row) => (
                  <TableRow key={`${row.provider}-${row.function}-${row.sku}`}>
                    <TableCell>{providerLabel(row.provider)}</TableCell>
                    <TableCell>{FUNCTION_LABEL[row.function as GeoFunction]?.label ?? row.function}</TableCell>
                    <TableCell className="font-mono text-xs">{row.sku}</TableCell>
                    <TableCell className="text-right tabular-nums">{Number(row.count).toLocaleString('pt-BR')}</TableCell>
                    <TableCell className="text-right tabular-nums">{fmtMoney(Number(row.est_cost_usd ?? 0))}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Credencial da Mapbox (etapa 281) */}
    </>
  );
}
