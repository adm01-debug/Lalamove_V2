import {
  Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { Loader2, MapPin } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import { GeoHeatmap } from '@/components/map/GeoHeatmap';
import type { GeoRow, WeightedGeoPoint } from '@/hooks/useAdvancedReports';
import type { RegionResolution } from '@/hooks/useRegionResolver';
import { fmtCurrency } from './constantes';

interface ReportsGeographyTabProps {
  geoResolution: RegionResolution;
  geoPoints: WeightedGeoPoint[];
  heatMetric: 'volume' | 'cost' | 'delay';
  setHeatMetric: (v: 'volume' | 'cost' | 'delay') => void;
  geography: GeoRow[];
  currency: string;
}

export function ReportsGeographyTab({
  geoResolution,
  geoPoints,
  heatMetric,
  setHeatMetric,
  geography,
  currency,
}: ReportsGeographyTabProps) {
  return (
    <div className="space-y-6">
  {geoResolution.isResolving && (
    <div className="flex items-center gap-2 rounded-lg border border-border bg-muted/40 px-4 py-2 text-sm text-muted-foreground">
      <Loader2 aria-hidden="true" className="w-4 h-4 animate-spin text-primary" />
      <span>
        Resolvendo regiões precisas via geolocalização… {geoResolution.total - geoResolution.pending}/{geoResolution.total}
      </span>
    </div>
  )}
  <Card variant="glass">
    <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
      <CardTitle className="text-base flex items-center gap-2"><MapPin aria-hidden="true" className="w-4 h-4 text-primary" /> Mapa de calor das entregas</CardTitle>
      <div className="flex gap-1 rounded-lg bg-muted/50 p-1">
        {([
          { key: 'volume', label: 'Volume' },
          { key: 'cost', label: 'Custo' },
          { key: 'delay', label: 'Atraso' },
        ] as const).map((m) => (
          <Button
            key={m.key}
            size="sm"
            variant={heatMetric === m.key ? 'default' : 'ghost'}
            className="h-7 px-3 text-xs"
            onClick={() => setHeatMetric(m.key)}
          >
            {m.label}
          </Button>
        ))}
      </div>
    </CardHeader>
    <CardContent>
      <GeoHeatmap points={geoPoints} metric={heatMetric} height={360} />
    </CardContent>
  </Card>
  <Card variant="glass">
    <CardHeader><CardTitle className="text-base flex items-center gap-2"><MapPin aria-hidden="true" className="w-4 h-4 text-primary" /> Entregas por região</CardTitle></CardHeader>

    <CardContent>
      <ResponsiveContainer width="100%" height={320}>
        <BarChart data={geography} layout="vertical">
          <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
          <XAxis type="number" stroke="hsl(var(--muted-foreground))" fontSize={12} />
          <YAxis type="category" dataKey="region" width={140} stroke="hsl(var(--muted-foreground))" fontSize={12} />
          <Tooltip contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 8 }} />
          <Bar dataKey="count" name="Entregas" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </CardContent>
  </Card>
  <Card variant="glass">
    <CardHeader><CardTitle className="text-base">Indicadores por região</CardTitle></CardHeader>
    <CardContent>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Região</TableHead>
            <TableHead className="text-right">Entregas</TableHead>
            <TableHead className="text-right">Custo total</TableHead>
            <TableHead className="text-right">Dist. média</TableHead>
            <TableHead className="text-right">Atraso médio</TableHead>
            <TableHead className="text-right">Pontualidade</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {geography.map((g) => (
            <TableRow key={g.region}>
              <TableCell className="font-medium max-w-[220px] truncate" title={g.region}>{g.region}</TableCell>
              <TableCell className="text-right">{g.count}</TableCell>
              <TableCell className="text-right">{fmtCurrency(g.totalCost, currency)}</TableCell>
              <TableCell className="text-right">{g.avgDistanceKm} km</TableCell>
              <TableCell className="text-right">{g.avgDelay} min</TableCell>
              <TableCell className="text-right">{g.onTimeRate}%</TableCell>
            </TableRow>
          ))}
          {geography.length === 0 && (
            <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground py-8">Sem dados geográficos para os filtros atuais.</TableCell></TableRow>
          )}
        </TableBody>
      </Table>
    </CardContent>
  </Card>
    </div>
  );
}
