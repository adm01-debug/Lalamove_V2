import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { StopProof } from '@/components/orders/orderDetail/tipos';

export function useOrderStopProofs(orderId: string | undefined, open: boolean) {
  return useQuery({
    queryKey: ['order-stop-proofs', orderId],
    queryFn: async (): Promise<StopProof[]> => {
      if (!orderId) return [];
      const { data, error } = await supabase
        .from('lalamove_stop_proofs')
        .select(
          'id, stop_id, pod_status, pod_image_url, pod_delivered_at, pop_status, pop_image_url, pop_picked_up_at, delivery_code, delivery_code_status',
        )
        .eq('order_id', orderId);
      if (error) throw error;
      return (data ?? []) as StopProof[];
    },
    enabled: !!orderId && open,
  });
}
