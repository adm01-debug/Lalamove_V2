import { RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { QueryState } from '@/components/ui/query-state';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  useNotificationLedger,
} from '@/hooks/useMessaging';
import { formatCents, formatDateTime, STATUS_VARIANT } from './formatadores';

export function LedgerTab() {
  const [status, setStatus] = useState('all');
  const ledger = useNotificationLedger(status);

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0">
        <div>
          <CardTitle className="flex items-center gap-2">
            <RefreshCw aria-hidden="true" className="h-5 w-5" /> Últimas mensagens
          </CardTitle>
          <CardDescription>Uma linha por tentativa: evento, canal, status e custo.</CardDescription>
        </div>
        <div className="flex items-center gap-2">
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger className="w-[160px]" aria-label="Filtrar por status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">todos</SelectItem>
              <SelectItem value="queued">queued</SelectItem>
              <SelectItem value="sent">sent</SelectItem>
              <SelectItem value="delivered">delivered</SelectItem>
              <SelectItem value="read">read</SelectItem>
              <SelectItem value="failed">failed</SelectItem>
              <SelectItem value="suppressed">suppressed</SelectItem>
              <SelectItem value="expired">expired</SelectItem>
            </SelectContent>
          </Select>
          <Button variant="outline" size="sm" onClick={() => ledger.refetch()}>
            Atualizar
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <QueryState
          isLoading={ledger.isLoading}
          isError={ledger.isError}
          error={ledger.error as Error}
          onRetry={() => ledger.refetch()}
          isEmpty={(ledger.data ?? []).length === 0}
          emptyText="Nenhuma mensagem registrada para este filtro."
        >
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Quando</TableHead>
                <TableHead>Evento</TableHead>
                <TableHead>Canal</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Destinatário</TableHead>
                <TableHead className="text-right">Custo</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(ledger.data ?? []).map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="whitespace-nowrap text-sm">
                    {formatDateTime(row.created_at)}
                  </TableCell>
                  <TableCell className="font-medium">{row.event}</TableCell>
                  <TableCell>
                    <Badge variant="outline">{row.channel}</Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant={STATUS_VARIANT[row.status] ?? 'secondary'}>{row.status}</Badge>
                  </TableCell>
                  <TableCell className="font-mono text-xs">{row.recipient_phone ?? '—'}</TableCell>
                  <TableCell className="text-right">{formatCents(row.cost_cents ?? 0)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </QueryState>
      </CardContent>
    </Card>
  );
}
