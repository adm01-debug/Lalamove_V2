import { useCallback, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import type { Order } from '@/types';
import { supabase } from '@/integrations/supabase/client';
import {
  evaluateOrderOperation,
  normalizeOrderStatus,
  validatePriorityFee,
} from '@/lib/lalamoveOrderEdit';
import { changeDriverReasonOptions, cancelOrderReasonOptions } from '@/lib/lalamoveReasons';
import { parseBRLInput } from '@/lib/money';
import { useFleetMutation, UapiError } from '@/hooks/useLalamoveUapi';
import { qk } from '@/lib/queryKeys';
import { mensagemDeErro } from '@/lib/edge-error';

/**
 * Estado, mutations e janelas de operacao do pedido.
 *
 * A view (`OrderActions`) so compoe; toda a regra de negocio — invalidacao das
 * queries apos cada operacao e a matriz canonica de janela — mora aqui.
 */
export function useOrderActionsController(order: Order, onOpenChange: (open: boolean) => void) {
  const [priorityFee, setPriorityFee] = useState('');
  const [priorityReason, setPriorityReason] = useState('');
  const [showPriorityInput, setShowPriorityInput] = useState(false);
  const [showChangeDriver, setShowChangeDriver] = useState(false);
  const [changeDriverReason, setChangeDriverReason] = useState<string>('');
  const [showCancel, setShowCancel] = useState(false);
  const [cancelReason, setCancelReason] = useState<string>('');
  const [cancelNotes, setCancelNotes] = useState<string>('');
  const [blockConfirmOpen, setBlockConfirmOpen] = useState(false);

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

  // Motivos vem do contrato canonico (src/lib/lalamoveReasons.ts) — a API
  // recusa qualquer codigo fora dessa lista com ERR_INVALID_FIELD.
  const changeDriverReasons = changeDriverReasonOptions;
  const cancelReasons = cancelOrderReasonOptions;

  const changeDriverMutation = useMutation({
    mutationFn: async ({
      orderId,
      driverLalamoveId,
      reason,
    }: {
      orderId: string;
      driverLalamoveId: string;
      reason: string;
    }) => {
      // A v3 só conhece o `driverId` da Lalamove. O UUID local de `drivers.id`
      // (usado em `order.driverId`) é recusado, então a troca sai com o
      // `drivers.lalamove_id` lido pelo `useRecentOrders`.
      const { data, error } = await supabase.functions.invoke('lalamove-api', {
        body: { action: 'change-driver', orderId, driverId: driverLalamoveId, reason },
      });
      if (error) throw error;
      return data;
    },
    onSuccess: (_data, vars) => {
      toast.success('Solicitacao de troca de motorista enviada');
      setShowChangeDriver(false);
      setChangeDriverReason('');
      invalidarPedido(vars.orderId);
    },
    onError: (err: Error) => toast.error('Erro ao trocar motorista', { description: err.message }),
  });

  // Frota enterprise no contexto do pedido: a UAPI aceita `driver_fid`, que é o
  // `lalamove_id` do motorista — nunca o UUID local de `drivers.id`.
  const fleetMutation = useFleetMutation();

  const handleFleetAction = async (action: 'add' | 'block') => {
    if (!order.driverLalamoveId) return;
    try {
      await fleetMutation.mutateAsync({ driverFid: order.driverLalamoveId, action });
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
      // Item 844: o body do erro traz o motivo da edge; `error.message` sozinho
      // vira "Edge Function returned a non-2xx status code".
      if (error) throw new Error(await mensagemDeErro(error, 'Falha ao cancelar o pedido'));
      return data;
    },
    onSuccess: (data, vars) => {
      // Item 844: a Lalamove pode cancelar e a gravacao local falhar — a edge
      // devolve `warning` + `db_sync: false`. Antes a tela dizia "sucesso" e o
      // pedido continuava como ativo no painel ate o proximo sync.
      const resposta = (typeof data === 'string' ? JSON.parse(data) : data) as
        | { warning?: string; db_sync?: boolean }
        | null;
      if (resposta?.db_sync === false || resposta?.warning) {
        toast.warning('Pedido cancelado na Lalamove, mas nao foi gravado aqui', {
          description: resposta?.warning ?? 'A reconciliacao corrige no proximo sync.',
          duration: 10000,
        });
      } else {
        toast.success('Pedido cancelado com sucesso');
      }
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
      toast.success('Bonus de prioridade aplicado', {
        description: 'A Lalamove recomputara o matching com o novo valor.',
      });
      setPriorityFee('');
      setPriorityReason('');
      setShowPriorityInput(false);
      invalidarPedido(vars.orderId);
    },
    onError: (err: Error) => toast.error('Erro ao adicionar bonus', { description: err.message }),
  });

  // Bloco B — a janela de cada operacao vem da matriz canonica (ERR_ORDER_EDIT
  // e afins sao previstos localmente, antes de gastar uma chamada na Lalamove).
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

  return {
    order,
    onOpenChange,
    priorityFee,
    setPriorityFee,
    priorityReason,
    setPriorityReason,
    showPriorityInput,
    setShowPriorityInput,
    showChangeDriver,
    setShowChangeDriver,
    changeDriverReason,
    setChangeDriverReason,
    showCancel,
    setShowCancel,
    cancelReason,
    setCancelReason,
    cancelNotes,
    setCancelNotes,
    blockConfirmOpen,
    setBlockConfirmOpen,
    changeDriverReasons,
    cancelReasons,
    changeDriverMutation,
    cancelMutation,
    priorityMutation,
    fleetMutation,
    handleFleetAction,
    invalidarPedido,
    cancelVerdict,
    priorityVerdict,
    changeDriverVerdict,
    editVerdict,
    canCancel,
    canAddPriority,
    canChangeDriver,
    isTerminal,
    priorityCheck,
  };
}

export type OrderActionsController = ReturnType<typeof useOrderActionsController>;
