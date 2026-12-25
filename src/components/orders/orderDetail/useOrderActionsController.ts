import { useCallback, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import type { Order } from '@/types';
import { supabase } from '@/integrations/supabase/client';
import {
  buildEditOrderStopsPatch,
  evaluateOrderOperation,
  normalizeOrderStatus,
  validateEditOrderStops,
  validatePriorityFee,
  type EditableStop,
} from '@/lib/lalamoveOrderEdit';
import { changeDriverReasonOptions, cancelOrderReasonOptions } from '@/lib/lalamoveReasons';
import { parseBRLInput } from '@/lib/money';
import { useFleetMutation, UapiError } from '@/hooks/useLalamoveUapi';
import { usePermissions } from '@/hooks/usePermissions';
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
  const [showEdit, setShowEdit] = useState(false);
  const [stopEdits, setStopEdits] = useState<Record<number, Partial<EditableStop>>>({});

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

  // Edicao do pedido (PATCH /v3/orders/{id}). O backender ja existia — case
  // 'edit-order' em lalamove-api e ORDER_EDITED no webhook —, mas nenhuma tela
  // chamava; o operador so via "Editar: motivo" quando a janela fechava.
  // As paradas vem de `lalamove_stops` (mesma query key do useOrderDetailData,
  // entao o cache e compartilhado e a invalidacao vale para os dois).
  const { data: editStopsData, isLoading: editStopsLoading } = useQuery({
    queryKey: ['order-stops', order.id],
    queryFn: async (): Promise<EditableStop[]> => {
      const { data, error } = await supabase
        .from('lalamove_stops')
        .select('stop_index,stop_id,address,contact_name,contact_phone,remarks')
        .eq('order_id', order.id)
        .order('stop_index');
      if (error) throw error;
      return (data ?? []).map((s) => ({
        stopIndex: s.stop_index,
        stopId: s.stop_id,
        address: s.address ?? '',
        contactName: s.contact_name ?? '',
        contactPhone: s.contact_phone ?? '',
        remarks: s.remarks ?? '',
      }));
    },
    enabled: !!order.id && showEdit,
  });

  const openEdit = () => {
    setStopEdits({});
    setShowEdit(true);
  };

  const clearEdit = () => {
    setShowEdit(false);
    setStopEdits({});
  };

  // O rascunho e um overlay por parada: o formulario nao precisa de useEffect
  // para semear estado, porque o dado vem do query (ja cacheado por order.id).
  const editedStops = useMemo(
    () => (editStopsData ?? []).map((s) => ({ ...s, ...stopEdits[s.stopIndex] })),
    [editStopsData, stopEdits],
  );

  const updateStop = (
    stopIndex: number,
    field: 'address' | 'contactName' | 'contactPhone' | 'remarks',
    value: string,
  ) =>
    setStopEdits((prev) => ({ ...prev, [stopIndex]: { ...prev[stopIndex], [field]: value } }));

  const editCheck = validateEditOrderStops(editStopsData ?? [], editedStops);

  const editMutation = useMutation({
    mutationFn: async ({ orderId, stops }: { orderId: string; stops: EditableStop[] }) => {
      const { data, error } = await supabase.functions.invoke('lalamove-api', {
        body: { action: 'edit-order', orderId, stops: buildEditOrderStopsPatch(stops) },
      });
      if (error) throw error;
      if (data && typeof data === 'object' && 'error' in data && (data as { error?: string }).error) {
        throw new Error((data as { error: string }).error);
      }
      return data;
    },
    onSuccess: (_data, vars) => {
      toast.success('Pedido editado', {
        description: 'A Lalamove aplica a mudança e avisa o motorista pelo webhook ORDER_EDITED.',
      });
      clearEdit();
      void queryClient.invalidateQueries({ queryKey: ['order-stops', order.id] });
      invalidarPedido(vars.orderId);
    },
    onError: (err: Error) => toast.error('Erro ao editar pedido', { description: err.message }),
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
<<<<<<< HEAD
  // F-15: trocar motorista e bonus exigem `manager` no servidor
  // (PAPEIS_POR_ACAO do lalamove-api; lalamove-uapi so barra o que e admin).
  // A tela mostrava os botoes para `operator` e o clique morria em 403.
  const { isManagerOrAbove } = usePermissions();
  const podeGerirFrota = isManagerOrAbove();
  const canAddPriority = priorityVerdict.allowed && podeGerirFrota;
=======
  const canAddPriority = priorityVerdict.allowed;
  // F-15: trocar motorista, bonus e favoritar/bloquear exigem `manager` no
  // servidor (PAPEIS_POR_ACAO do lalamove-api; lalamove-uapi so barra o que e
  // admin). A tela mostrava os botoes para `operator` e o clique morria em 403.
  const { isManagerOrAbove } = usePermissions();
  const podeGerirFrota = isManagerOrAbove();
>>>>>>> origin/claude/fix-lote-edge-front-261217-2145
  const canChangeDriver = changeDriverVerdict.allowed && podeGerirFrota;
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
    podeGerirFrota,
    isTerminal,
    priorityCheck,
    showEdit,
    openEdit,
    clearEdit,
    editStopsData,
    editStopsLoading,
    editedStops,
    updateStop,
    editCheck,
    editMutation,
  };
}

export type OrderActionsController = ReturnType<typeof useOrderActionsController>;
