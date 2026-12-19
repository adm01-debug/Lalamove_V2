import { Plus, ShieldOff, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { QueryState } from '@/components/ui/query-state';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  useAddNotificationOptout,
  useNotificationOptouts,
  useRemoveNotificationOptout,
} from '@/hooks/useMessaging';
import { formatDateTime } from './formatadores';

export function OptoutsTab() {
  const optouts = useNotificationOptouts();
  const add = useAddNotificationOptout();
  const remove = useRemoveNotificationOptout();
  const [phone, setPhone] = useState('');
  const [reason, setReason] = useState('');

  const submit = () => {
    add.mutate(
      { phone, reason: reason.trim() || null },
      {
        onSuccess: () => {
          toast.success('Número bloqueado para avisos');
          setPhone('');
          setReason('');
        },
        onError: (error) => toast.error(`Falha: ${(error as Error).message}`),
      },
    );
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldOff aria-hidden="true" className="h-5 w-5" /> Bloquear número
          </CardTitle>
          <CardDescription>
            Números em opt-out não recebem nenhum aviso — o motor apenas registra a supressão.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-end gap-3">
          <div className="space-y-2">
            <Label htmlFor="optout-phone">Telefone</Label>
            <Input
              id="optout-phone"
              value={phone}
              placeholder="5511999999999"
              onChange={(event) => setPhone(event.target.value)}
            />
          </div>
          <div className="min-w-[240px] flex-1 space-y-2">
            <Label htmlFor="optout-reason">Motivo</Label>
            <Input
              id="optout-reason"
              value={reason}
              placeholder="pedido do motorista"
              onChange={(event) => setReason(event.target.value)}
            />
          </div>
          <Button onClick={submit} disabled={add.isPending || phone.trim().length === 0}>
            <Plus aria-hidden="true" className="mr-2 h-4 w-4" /> {add.isPending ? 'Salvando…' : 'Bloquear'}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Números bloqueados</CardTitle>
          <CardDescription>Consumido por is_phone_opted_out antes de cada envio.</CardDescription>
        </CardHeader>
        <CardContent>
          <QueryState
            isLoading={optouts.isLoading}
            isError={optouts.isError}
            error={optouts.error as Error}
            onRetry={() => optouts.refetch()}
            isEmpty={(optouts.data ?? []).length === 0}
            emptyText="Nenhum opt-out registrado."
          >
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Telefone</TableHead>
                  <TableHead>Motivo</TableHead>
                  <TableHead>Registrado em</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(optouts.data ?? []).map((row) => (
                  <TableRow key={row.phone}>
                    <TableCell className="font-mono text-sm">{row.phone}</TableCell>
                    <TableCell>{row.reason ?? '—'}</TableCell>
                    <TableCell>{formatDateTime(row.created_at)}</TableCell>
                    <TableCell className="text-right">
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={`Remover opt-out de ${row.phone}`}
                        disabled={remove.isPending}
                        onClick={() =>
                          remove.mutate(row.phone, {
                            onSuccess: () => toast.success('Opt-out removido'),
                            onError: (error) => toast.error(`Falha: ${(error as Error).message}`),
                          })
                        }
                      >
                        <Trash2 aria-hidden="true" className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </QueryState>
        </CardContent>
      </Card>
    </div>
  );
}
