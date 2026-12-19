import {
  Bar, CartesianGrid, Cell, ComposedChart, Legend, Line, LineChart, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { Clock, Minus, PackageCheck, TrendingDown, TrendingUp, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { ComparisonSummary, DailyComparisonPoint, DailyPoint, PerformanceSummary } from '@/hooks/useAdvancedReports';
import { cn } from '@/lib/utils';
import { CHART_COLORS } from './constantes';
import { KpiCard } from './StatsCards';

interface ReportsPerformanceTabProps {
  performance: PerformanceSummary;
  daily: DailyPoint[];
  statusPie: Array<{ name: string; value: number }>;
  comparison: ComparisonSummary;
  compareMetric: 'deliveries' | 'cost';
  setCompareMetric: (v: 'deliveries' | 'cost') => void;
  compareDelta: number;
  dailyComparison: DailyComparisonPoint[];
}

export function ReportsPerformanceTab({
  performance,
  daily,
  statusPie,
  comparison,
  compareMetric,
  setCompareMetric,
  compareDelta,
  dailyComparison,
}: ReportsPerformanceTabProps) {
  return (
    <div className="space-y-6">
  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
    <KpiCard icon={PackageCheck} label="Taxa de conclusão" value={`${performance.completionRate}%`} />
    <KpiCard icon={X} label="Taxa de cancelamento" value={`${performance.cancellationRate}%`} />
    <KpiCard icon={Clock} label="Duração média" value={`${performance.avgDuration} min`} />
    <KpiCard icon={PackageCheck} label="Conformidade POD" value={`${performance.podComplianceRate}%`} />
  </div>
  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
    <Card variant="glass">
      <CardHeader><CardTitle className="text-base">Volume e atraso médio por dia</CardTitle></CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={300}>
          <ComposedChart data={daily}>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
            <XAxis dataKey="date" stroke="hsl(var(--muted-foreground))" fontSize={12} />
            <YAxis yAxisId="left" stroke="hsl(var(--muted-foreground))" fontSize={12} />
            <YAxis yAxisId="right" orientation="right" stroke="hsl(var(--muted-foreground))" fontSize={12} />
            <Tooltip contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 8 }} />
            <Legend />
            <Bar yAxisId="left" dataKey="deliveries" name="Entregas" fill="hsl(var(--info))" radius={[4, 4, 0, 0]} />
            <Line yAxisId="right" type="monotone" dataKey="avgDelay" name="Atraso médio (min)" stroke="hsl(var(--warning))" strokeWidth={2} />
          </ComposedChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
    <Card variant="glass">
      <CardHeader><CardTitle className="text-base">Distribuição de status</CardTitle></CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={300}>
          <PieChart>
            <Pie data={statusPie} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={100} label>
              {statusPie.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
            </Pie>
            <Tooltip contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 8 }} />
            <Legend />
          </PieChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  </div>
  <Card variant="glass">
    <CardHeader className="flex-row items-center justify-between gap-4 space-y-0">
      <CardTitle className="text-base flex items-center gap-2">
        {compareMetric === 'deliveries' ? 'Entregas' : 'Custo'} por dia — período atual vs. anterior
        {comparison.hasPrevious && (
          <Badge
            variant="outline"
            className={cn(
              'gap-1 text-xs',
              compareDelta > 0
                ? 'border-emerald-500/40 text-emerald-500'
                : compareDelta < 0
                  ? 'border-rose-500/40 text-rose-500'
                  : 'text-muted-foreground',
            )}
          >
            {compareDelta > 0 ? <TrendingUp aria-hidden="true" className="w-3 h-3" /> : compareDelta < 0 ? <TrendingDown aria-hidden="true" className="w-3 h-3" /> : <Minus aria-hidden="true" className="w-3 h-3" />}
            {compareDelta > 0 ? '+' : ''}{compareDelta}%
          </Badge>
        )}
      </CardTitle>
      <div className="flex rounded-lg border border-border p-0.5">
        <Button
          size="sm"
          variant={compareMetric === 'deliveries' ? 'default' : 'ghost'}
          className="h-7 px-3 text-xs"
          onClick={() => setCompareMetric('deliveries')}
        >
          Entregas
        </Button>
        <Button
          size="sm"
          variant={compareMetric === 'cost' ? 'default' : 'ghost'}
          className="h-7 px-3 text-xs"
          onClick={() => setCompareMetric('cost')}
        >
          Custo
        </Button>
      </div>
    </CardHeader>
    <CardContent>
      {!comparison.hasPrevious ? (
        <p className="text-sm text-muted-foreground py-12 text-center">
          Sem dados suficientes do período anterior para comparação.
        </p>
      ) : (
        <ResponsiveContainer width="100%" height={320}>
          <LineChart data={dailyComparison}>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
            <XAxis dataKey="label" stroke="hsl(var(--muted-foreground))" fontSize={12} interval="preserveStartEnd" />
            <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} allowDecimals={false} />
            <Tooltip contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 8 }} />
            <Legend />
            <Line type="monotone" dataKey={compareMetric === 'deliveries' ? 'current' : 'currentCost'} name="Período atual" stroke="hsl(var(--primary))" strokeWidth={2} dot={false} />
            <Line type="monotone" dataKey={compareMetric === 'deliveries' ? 'previous' : 'previousCost'} name="Período anterior" stroke="hsl(var(--muted-foreground))" strokeWidth={2} strokeDasharray="5 5" dot={false} />
          </LineChart>
        </ResponsiveContainer>
      )}
    </CardContent>
  </Card>
    </div>
  );
}
