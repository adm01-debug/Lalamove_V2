import { Coins } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { QueryState } from '@/components/ui/query-state';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  useMessagingSettings,
  useMessagingUsage,
} from '@/hooks/useMessaging';
import { formatCents } from './formatadores';

export function UsageTab() {
  const usage = useMessagingUsage();
  const settings = useMessagingSettings();

  if (usage.isLoading || settings.isLoading) return <QueryState isLoading />;
  if (usage.isError) {
    return <QueryState isError error={usage.error as Error} onRetry={() => usage.refetch()} />;
  }

  const budget = settings.data?.monthly_budget_cents ?? 0;
  const spent = usage.data?.monthCostCents ?? 0;
  const percent = budget > 0 ? Math.min(100, Math.round((spent / budget) * 100)) : 0;
  const rows = usage.data?.rows ?? [];
  const totals = rows.reduce(
    (acc, row) => ({
      messages: acc.messages + (row.messages ?? 0),
      segments: acc.segments + (row.segments ?? 0),
      cost: acc.cost + (row.cost_cents ?? 0),
    }),
    { messages: 0, segments: 0, cost: 0 },
  );

  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="glass-card">
          <CardHeader className="pb-2">
            <CardDescription>Gasto no mês</CardDescription>
            <CardTitle className="flex items-center gap-2 text-2xl">
              <Coins aria-hidden="true" className="h-5 w-5" /> {formatCents(spent)}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <Progress value={percent} />
            <p className="text-xs text-muted-foreground">
              {budget > 0
                ? `${percent}% de ${formatCents(budget)}`
                : 'Teto não definido — envio real bloqueado'}
            </p>
          </CardContent>
        </Card>

        <Card className="glass-card">
          <CardHeader className="pb-2">
            <CardDescription>Mensagens no mês</CardDescription>
            <CardTitle className="text-2xl">{totals.messages}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">Somatório de messaging_usage</p>
          </CardContent>
        </Card>

        <Card className="glass-card">
          <CardHeader className="pb-2">
            <CardDescription>Segmentos no mês</CardDescription>
            <CardTitle className="text-2xl">{totals.segments}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">Custo: {formatCents(totals.cost)}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Consumo por dia e canal</CardTitle>
          <CardDescription>Últimos 60 registros de messaging_usage.</CardDescription>
        </CardHeader>
        <CardContent>
          {rows.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Nenhum consumo registrado. Em modo sombra as mensagens não geram custo.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Dia</TableHead>
                  <TableHead>Canal</TableHead>
                  <TableHead>Provider</TableHead>
                  <TableHead className="text-right">Mensagens</TableHead>
                  <TableHead className="text-right">Segmentos</TableHead>
                  <TableHead className="text-right">Custo</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={`${row.day}-${row.channel}-${row.provider}`}>
                    <TableCell>{row.day}</TableCell>
                    <TableCell>
                      <Badge variant="outline">{row.channel}</Badge>
                    </TableCell>
                    <TableCell>{row.provider}</TableCell>
                    <TableCell className="text-right">{row.messages}</TableCell>
                    <TableCell className="text-right">{row.segments}</TableCell>
                    <TableCell className="text-right">{formatCents(row.cost_cents ?? 0)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

