import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { TrendingUp } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import type { CostSummary, DailyPoint } from '@/hooks/useAdvancedReports';
import { fmtCurrency } from './constantes';

interface ReportsCostTabProps {
  cost: CostSummary;
  daily: DailyPoint[];
}

export function ReportsCostTab({ cost, daily }: ReportsCostTabProps) {
  return (
    <div className="space-y-6">
  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
    <Card variant="glass">
      <CardHeader><CardTitle className="text-base flex items-center gap-2"><TrendingUp aria-hidden="true" className="w-4 h-4 text-primary" /> Custo diário</CardTitle></CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={280}>
          <AreaChart data={daily}>
            <defs>
              <linearGradient id="costGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.4} />
                <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
            <XAxis dataKey="date" stroke="hsl(var(--muted-foreground))" fontSize={12} />
            <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} />
            <Tooltip formatter={(v) => fmtCurrency(Number(v), cost.currency)} contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 8 }} />
            <Area type="monotone" dataKey="cost" name="Custo" stroke="hsl(var(--primary))" fill="url(#costGrad)" />
          </AreaChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
    <Card variant="glass">
      <CardHeader><CardTitle className="text-base">Custo por departamento / centro de custo</CardTitle></CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={280}>
          <BarChart data={cost.byGroup.slice(0, 8)} layout="vertical">
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
            <XAxis type="number" stroke="hsl(var(--muted-foreground))" fontSize={12} />
            <YAxis type="category" dataKey="label" width={110} stroke="hsl(var(--muted-foreground))" fontSize={12} />
            <Tooltip formatter={(v) => fmtCurrency(Number(v), cost.currency)} contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 8 }} />
            <Bar dataKey="total" name="Custo" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  </div>
  <Card variant="glass">
    <CardHeader><CardTitle className="text-base">Detalhamento de custos</CardTitle></CardHeader>
    <CardContent>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Grupo</TableHead>
            <TableHead className="text-right">Entregas</TableHead>
            <TableHead className="text-right">Custo total</TableHead>
            <TableHead className="text-right">Custo médio</TableHead>
            <TableHead className="text-right">% do total</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {cost.byGroup.map((g) => (
            <TableRow key={g.label}>
              <TableCell className="font-medium">{g.label}</TableCell>
              <TableCell className="text-right">{g.count}</TableCell>
              <TableCell className="text-right">{fmtCurrency(g.total, cost.currency)}</TableCell>
              <TableCell className="text-right">{fmtCurrency(g.avg, cost.currency)}</TableCell>
              <TableCell className="text-right">{g.percentage}%</TableCell>
            </TableRow>
          ))}
          {cost.byGroup.length === 0 && (
            <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground py-8">Sem dados de custo para os filtros atuais.</TableCell></TableRow>
          )}
        </TableBody>
      </Table>
    </CardContent>
  </Card>
    </div>
  );
}
