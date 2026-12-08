import { useCallback, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { User, Loader2, Shield, XCircle, DollarSign, Zap, Star, Ban } from 'lucide-react';
import { toast } from 'sonner';
import { Order } from '@/types';
import { supabase } from '@/integrations/supabase/client';
import {
  evaluateOrderOperation,
  normalizeOrderStatus,
  validatePriorityFee,
} from '@/lib/lalamoveOrderEdit';
import { changeDriverReasonOptions, cancelOrderReasonOptions } from '@/lib/lalamoveReasons';
import { maskBRLInput, parseBRLInput } from '@/lib/money';
import { useFleetMutation, UapiError } from '@/hooks/useLalamoveUapi';
import { qk } from '@/lib/queryKeys';

export function OrderActions({
  order,
  onOpenChange,
}: {
  order: Order;
  onOpenChange: (open: boolean) => void;
}) {
  const [priorityFee, setPriorityFee] = useState('');
  const [priorityReason, setPriorityReason] = useState('');
  const [showPriorityInput, setShowPriorityInput] = useState(false);
  const [showChangeDriver, setShowChangeDriver] = useState(false);
  const [changeDriverReason, setChangeDriverReason] = useState<string>('');
  const [showCancel, setShowCancel] = useState(false);
  const [cancelReason, setCancelReason] = useState<string>('');
  const [cancelNotes, setCancelNotes] = useState<string>('');

  // Etapa 78: as chamadas de cancelar/trocar motorista/bonus mudam o pedido na
  // Lalamove, mas nenhuma query era invalidada — o modal e a lista seguiam
  // mostrando o status antigo ate o polling. Uma funcao so, usada pelas tres.
  const queryClient = useQueryClient();
  const invalidarPedido = useCallback(
    (orderId: string) => {
      void queryClient.invalidateQueries({ queryKey: qk.recentOrders.all() });
      void queryClient.invalidateQueries({ queryKey: qk.orders.all() });
      void queryClient.invalidateQueries({ queryKey: qk.orderStats.all() });
      void queryClient.invalidateQueries({ queryKey: qk.llm.order(orderId) });
      void queryClient.invalidateQueries({ queryKey: qk.orderStatusHistory.of(orderId) });
      void queryClient.invalidateQueries({ queryKey: qk.orderGeoEvents.of(orderId) });
    },
    [queryClient],
  );

  // Motivos vêm do contrato canônico (src/lib/lalamoveReasons.ts) — a API
  // recusa qualquer código fora dessa lista com ERR_INVALID_FIELD.
  const changeDriverReasons = changeDriverReasonOptions;
  const cancelReasons = cancelOrderReasonOptions;

  const changeDriverMutation = useMutation({
    mutationFn: async ({
      orderId,
      driverId,
      reason,
    }: {
      orderId: string;
      driverId: string;
      reason: string;
    }) => {
      const { data, error } = await supabase.functions.invoke('lalamove-api', {
        body: { action: 'change-driver', orderId, driverId, reason },
      });
      if (error) throw error;
      return data;
    },
    onSuccess: (_data, vars) => {
      toast.success('Solicitação de troca de motorista enviada');
      setShowChangeDriver(false);
      setChangeDriverReason('');
      invalidarPedido(vars.orderId);
    },
    onError: (err: Error) => toast.error('Erro ao trocar motorista', { description: err.message }),
  });

  // Frota enterprise no contexto do pedido: o `driverId` da v3 é o mesmo
  // identificador aceito pelas listas de favoritos/bloqueados da UAPI.
  const fleetMutation = useFleetMutation();

  const [blockConfirmOpen, setBlockConfirmOpen] = useState(false);

  const handleFleetAction = async (action: 'add' | 'block') => {
    if (!order.driverId) return;
    try {
      await fleetMutation.mutateAsync({ driverFid: order.driverId, action });
      void queryClient.invalidateQueries({ queryKey: qk.uapi.all() });
      toast.success(
        action === 'add'
          ? 'Motorista adicionado aos favoritos.'
          : 'Motorista bloqueado para pedidos futuros.',
      );
    } catch (err) {
      toast.error(err instanceof UapiError ? err.message : 'Falha ao atualizar a frota Lalamove.');
    }
  };

  const cancelMutation = useMutation({
    mutationFn: async ({
      orderId,
      reason,
      notes,
    }: {
      orderId: string;
      reason: string;
      notes: string;
    }) => {
      const { data, error } = await supabase.functions.invoke('lalamove-api', {
        body: { action: 'cancel', orderId, reason, notes: notes || undefined },
      });
      if (error) throw error;
      return data;
    },
    onSuccess: (_data, vars) => {
      toast.success('Pedido cancelado com sucesso');
      setShowCancel(false);
      setCancelReason('');
      setCancelNotes('');
      onOpenChange(false);
      invalidarPedido(vars.orderId);
    },
    onError: (err: Error) => toast.error('Erro ao cancelar', { description: err.message }),
  });

  const priorityMutation = useMutation({
    mutationFn: async ({
      orderId,
      amount,
      reason,
    }: {
      orderId: string;
      amount: string;
      reason: string;
    }) => {
      const { data, error } = await supabase.functions.invoke('lalamove-api', {
        body: { action: 'priority-fee', orderId, amount, reason: reason || undefined },
      });
      if (error) throw error;
      if (
        data &&
        typeof data === 'object' &&
        'error' in data &&
        (data as { error?: string }).error
      ) {
        throw new Error((data as { error: string }).error);
      }
      return data;
    },
    onSuccess: (_data, vars) => {
      toast.success('Bônus de prioridade aplicado', {
        description: 'A Lalamove recomputará o matching com o novo valor.',
      });
      setPriorityFee('');
      setPriorityReason('');
      setShowPriorityInput(false);
      invalidarPedido(vars.orderId);
    },
    onError: (err: Error) => toast.error('Erro ao adicionar bônus', { description: err.message }),
  });

  // Bloco B — a janela de cada operação vem da matriz canônica (ERR_ORDER_EDIT
  // e afins são previstos localmente, antes de gastar uma chamada na Lalamove).
  // FA-58: a troca de motorista só vale 15 min após o aceite; o aceite é a
  // última entrada em ON_GOING no histórico de status do pedido.
  const { data: driverMatchedAt } = useQuery({
    queryKey: [...qk.orderStatusHistory.of(order.id), 'aceite-motorista'],
    queryFn: async (): Promise<string | null> => {
      const { data, error } = await supabase
        .from('lalamove_status_history')
        .select('status, created_at')
        .eq('order_id', order.id)
        .order('created_at', { ascending: false });
      if (error) throw error;
      const aceite = (data ?? []).find((h) => normalizeOrderStatus(h.status) === 'ON_GOING');
      return aceite?.created_at ?? null;
    },
    enabled: !!order.id && normalizeOrderStatus(order.status) === 'ON_GOING',
    staleTime: 15_000,
  });
  const editContext = {
    status: order.status,
    driverId: order.driverId ?? '',
    driverMatchedAt: driverMatchedAt ?? null,
  };
  const cancelVerdict = evaluateOrderOperation('cancel', editContext);
  const priorityVerdict = evaluateOrderOperation('priorityFee', editContext);
  const changeDriverVerdict = evaluateOrderOperation('changeDriver', editContext);
  const editVerdict = evaluateOrderOperation('edit', editContext);

  const canCancel = cancelVerdict.allowed;
  const canAddPriority = priorityVerdict.allowed;
  const canChangeDriver = changeDriverVerdict.allowed;
  const isTerminal = ['COMPLETED', 'CANCELLED', 'REJECTED', 'EXPIRED'].includes(order.status);

  const priorityCheck = validatePriorityFee(parseBRLInput(priorityFee));

  return (
    <div className="flex flex-col gap-3 pt-4 border-t border-border/50">
      {/* Bloco B — janela de operações (previne ERR_ORDER_EDIT/ERR_CANCELLATION). */}
      {!isTerminal && (!editVerdict.allowed || !canCancel || !canAddPriority) && (
        <div className="rounded-md border border-border/50 bg-muted/40 p-3 space-y-1">
          <p className="text-xs font-semibold text-foreground flex items-center gap-1.5">
            <Shield className="w-3.5 h-3.5 text-muted-foreground" />
            Operações indisponíveis neste status
          </p>
          {!editVerdict.allowed && (
            <p className="text-xs text-muted-foreground">Editar: {editVerdict.reason}</p>
          )}
          {!canCancel && (
            <p className="text-xs text-muted-foreground">Cancelar: {cancelVerdict.reason}</p>
          )}
          {!canAddPriority && (
            <p className="text-xs text-muted-foreground">Bônus: {priorityVerdict.reason}</p>
          )}
          {!canChangeDriver && (
            <p className="text-xs text-muted-foreground">
              Trocar motorista: {changeDriverVerdict.reason}
            </p>
          )}
        </div>
      )}
      {/* Priority Fee */}
      {canAddPriority && (
        <div className="space-y-2">
          {showPriorityInput ? (
            <div className="space-y-2 rounded-md border border-warning/40 bg-warning/5 p-3">
              <p className="text-sm font-medium text-foreground flex items-center gap-1.5">
                <Zap className="w-4 h-4 text-warning" /> Bônus de prioridade (Lalamove v3)
              </p>
              <p className="text-xs text-muted-foreground">
                O valor deve ser <strong>maior</strong> que o atual — a Lalamove não permite
                reduções. Teto de segurança: R$ 500,00.
              </p>
              <div className="flex items-center gap-2">
                <DollarSign className="w-4 h-4 text-muted-foreground shrink-0" />
                <Input
                  placeholder="Valor (ex: 5,00)"
                  value={priorityFee}
                  onChange={(e) => setPriorityFee(maskBRLInput(e.target.value))}
                  inputMode="numeric"
                  className="w-32"
                  aria-label="Valor do bônus"
                />
              </div>
              {priorityFee && priorityCheck.error && (
                <p className="text-xs text-destructive" role="alert">
                  {priorityCheck.error}
                </p>
              )}

              <textarea
                value={priorityReason}
                onChange={(e) => setPriorityReason(e.target.value.slice(0, 200))}
                placeholder="Motivo (opcional, máx. 200 caracteres — ex.: pedido urgente do cliente)"
                className="w-full min-h-16 rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                aria-label="Motivo do bônus"
              />
              <div className="flex gap-2 justify-end">
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setShowPriorityInput(false);
                    setPriorityFee('');
                    setPriorityReason('');
                  }}
                >
                  Cancelar
                </Button>
                <Button
                  size="sm"
                  onClick={() =>
                    priorityMutation.mutate({
                      orderId: order.lalamoveId,
                      amount: String(priorityCheck.amount),
                      reason: priorityReason,
                    })
                  }
                  disabled={priorityMutation.isPending || !priorityCheck.valid}
                >
                  {priorityMutation.isPending ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    'Confirmar bônus'
                  )}
                </Button>
              </div>
            </div>
          ) : (
            <Button
              variant="outline"
              size="sm"
              className="gap-2"
              onClick={() => setShowPriorityInput(true)}
            >
              <Zap className="w-4 h-4" />
              Adicionar bônus de prioridade
            </Button>
          )}
        </div>
      )}

      {/* Change Driver */}
      {canChangeDriver && (
        <div className="space-y-2">
          {showChangeDriver ? (
            <div className="flex flex-wrap items-center gap-2">
              <User className="w-4 h-4 text-muted-foreground shrink-0" />
              <Select value={changeDriverReason} onValueChange={setChangeDriverReason}>
                <SelectTrigger aria-label="Motivo da troca de motorista" className="w-64">
                  <SelectValue placeholder="Selecione o motivo" />
                </SelectTrigger>
                <SelectContent>
                  {changeDriverReasons.map((r) => (
                    <SelectItem key={r.value} value={r.value}>
                      {r.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button
                    size="sm"
                    variant="destructive"
                    disabled={changeDriverMutation.isPending || !changeDriverReason}
                  >
                    {changeDriverMutation.isPending ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      'Confirmar Troca'
                    )}
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Trocar motorista</AlertDialogTitle>
                    <AlertDialogDescription>
                      Confirmar solicitação de troca de motorista?
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancelar</AlertDialogCancel>
                    <AlertDialogAction
                      onClick={() => {
                        if (!order.driverId || !changeDriverReason) return;
                        changeDriverMutation.mutate({
                          orderId: order.lalamoveId,
                          driverId: order.driverId,
                          reason: changeDriverReason,
                        });
                      }}
                    >
                      Confirmar Troca
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
              <Button size="sm" variant="ghost" onClick={() => setShowChangeDriver(false)}>
                Cancelar
              </Button>
            </div>
          ) : (
            <Button
              variant="outline"
              size="sm"
              className="gap-2"
              onClick={() => setShowChangeDriver(true)}
            >
              <User className="w-4 h-4" />
              Trocar Motorista
            </Button>
          )}
        </div>
      )}

      {/* Frota no contexto do pedido — favoritar/bloquear o motorista atual */}
      {order.driverId && (
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            className="gap-2"
            disabled={fleetMutation.isPending}
            onClick={() => handleFleetAction('add')}
          >
            <Star className="w-4 h-4" />
            Favoritar motorista
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="gap-2"
            disabled={fleetMutation.isPending}
            onClick={() => setBlockConfirmOpen(true)}
          >
            <Ban className="w-4 h-4" />
            Bloquear motorista
          </Button>

          {/* Etapa 266: bloqueio vale para todos os pedidos futuros da conta, e
              ficava a um clique de distancia do 'Favoritar'. */}
          <AlertDialog open={blockConfirmOpen} onOpenChange={setBlockConfirmOpen}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Bloquear este motorista?</AlertDialogTitle>
                <AlertDialogDescription>
                  {order.driverName || 'O motorista'} deixará de ser oferecido em{' '}
                  <strong>todos os pedidos futuros</strong> da conta corporativa, não só neste. Dá
                  para desfazer no painel de frota.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                <AlertDialogAction
                  onClick={() => {
                    setBlockConfirmOpen(false);
                    void handleFleetAction('block');
                  }}
                >
                  Bloquear motorista
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      )}

      {/* Cancel with reason */}
      {canCancel && showCancel && (
        <div className="space-y-2 rounded-md border border-destructive/40 bg-destructive/5 p-3">
          <p className="text-sm font-medium text-foreground">Motivo do cancelamento</p>
          <Select value={cancelReason} onValueChange={setCancelReason}>
            <SelectTrigger aria-label="Motivo do cancelamento" className="w-full">
              <SelectValue placeholder="Selecione o motivo" />
            </SelectTrigger>
            <SelectContent>
              {cancelReasons.map((r) => (
                <SelectItem key={r.value} value={r.value}>
                  {r.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <textarea
            value={cancelNotes}
            onChange={(e) => setCancelNotes(e.target.value.slice(0, 1000))}
            placeholder="Observações (opcional, máx. 1000 caracteres)"
            className="w-full min-h-20 rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label="Observações do cancelamento"
          />
          <div className="flex gap-2 justify-end">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setShowCancel(false);
                setCancelReason('');
                setCancelNotes('');
              }}
            >
              Voltar
            </Button>
            <Button
              size="sm"
              variant="destructive"
              disabled={cancelMutation.isPending || !cancelReason}
              onClick={() =>
                cancelMutation.mutate({
                  orderId: order.lalamoveId,
                  reason: cancelReason,
                  notes: cancelNotes,
                })
              }
            >
              {cancelMutation.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <XCircle className="w-4 h-4" />
              )}
              Confirmar Cancelamento
            </Button>
          </div>
        </div>
      )}

      <div className="flex justify-between items-center">
        <div>
          {canCancel && !showCancel && (
            <Button
              variant="destructive"
              size="sm"
              className="gap-2"
              onClick={() => setShowCancel(true)}
              disabled={cancelMutation.isPending}
            >
              <XCircle className="w-4 h-4" />
              Cancelar Pedido
            </Button>
          )}
        </div>
        <Button variant="outline" onClick={() => onOpenChange(false)}>
          Fechar
        </Button>
      </div>
    </div>
  );
}
