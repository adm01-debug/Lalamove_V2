import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { qk } from '@/lib/queryKeys';
import { assinarUi } from '@/lib/uiChannel';

/**
 * Item 509 (UX-157): um pedido criado em outra aba aparece aqui sem recarregar.
 * O tema e o menu lateral cuidam do proprio evento nos respectivos hooks.
 */
export function useSincroniaEntreAbas(): void {
  const queryClient = useQueryClient();
  useEffect(() => {
    return assinarUi((evento) => {
      if (evento.tipo !== 'pedido-criado') return;
      void queryClient.invalidateQueries({ queryKey: qk.orders.all() });
      void queryClient.invalidateQueries({ queryKey: qk.recentOrders.all() });
    });
  }, [queryClient]);
}
