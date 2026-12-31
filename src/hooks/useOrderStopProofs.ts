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
        .select('*')
        .eq('order_id', orderId);
      if (error) throw error;
      return (data ?? []) as StopProof[];
    },
    enabled: !!orderId && open,
  });
}
