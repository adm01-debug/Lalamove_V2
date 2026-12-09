import { useCallback } from 'react';
import { useQueries, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { qk } from '@/lib/queryKeys';

/**
 * Contadores da sidebar (item 53).
 * Três counts em paralelo via `useQueries`, com `staleTime` de 30 s e cache
 * compartilhado entre `Sidebar` e `MobileSidebar` — em vez de três queries
 * sequenciais repetidas a cada montagem.
 */

const STALE_TIME_MS = 30_000;

/**
 * Etapa 148 (M-066): traduz o resultado de uma consulta de contagem em badge.
 * `null` = não há número confiável (consulta falhou ou o banco não informou),
 * diferente de 0, que é uma contagem real de zero pendências.
 */
export function badgeCount(
  result: { data: number | null | undefined; isError: boolean },
): number | null {
  if (result.isError) return null;
  return result.data ?? null;
}

// `count` indefinido nao e zero: falha de consulta precisa virar erro do
// react-query (badge some), senao a sidebar anuncia 0 alerta com o banco fora.
async function countUnreadAlerts(): Promise<number | null> {
  const { count, error } = await supabase
    .from('alerts')
    .select('*', { count: 'exact', head: true })
    .eq('is_read', false)
    .eq('is_dismissed', false);
  if (error) throw error;
  // Etapa 148 (M-066): `count` indefinido significa "a consulta falhou", não "zero".
  // Devolvendo null o badge desaparece em vez de afirmar que não há trabalho pendente.
  return count ?? null;
}

async function countPendingApprovals(): Promise<number | null> {
  const { count, error } = await supabase
    .from('driver_approval_queue')
    .select('*', { count: 'exact', head: true })
    .eq('status', 'PENDING');
  if (error) throw error;
  // Etapa 148 (M-066): `count` indefinido significa "a consulta falhou", não "zero".
  // Devolvendo null o badge desaparece em vez de afirmar que não há trabalho pendente.
  return count ?? null;
}

async function countOpenIncidents(): Promise<number | null> {
  const { count, error } = await supabase
    .from('driver_incidents')
    .select('*', { count: 'exact', head: true })
    .eq('resolved', false);
  if (error) throw error;
  // Etapa 148 (M-066): `count` indefinido significa "a consulta falhou", não "zero".
  // Devolvendo null o badge desaparece em vez de afirmar que não há trabalho pendente.
  return count ?? null;
}

export function useSidebarCounts() {
  const queryClient = useQueryClient();
  const results = useQueries({
    queries: [
      { queryKey: [...qk.sidebarCounts.all(), 'alerts'], queryFn: countUnreadAlerts, staleTime: STALE_TIME_MS },
      { queryKey: [...qk.sidebarCounts.all(), 'approvals'], queryFn: countPendingApprovals, staleTime: STALE_TIME_MS },
      { queryKey: [...qk.sidebarCounts.all(), 'incidents'], queryFn: countOpenIncidents, staleTime: STALE_TIME_MS },
    ],
  });

  // QA-214: o array `results` do useQueries e novo a cada render, entao refetchCounts
  // mudava de identidade e o efeito do realtime (que depende de onUpdate) refazia
  // removeChannel/subscribe a cada render. Invalidar pelo queryKey e estavel.
  const refetchCounts = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: qk.sidebarCounts.all() });
  }, [queryClient]);

  return {
    // null quando a contagem não é confiável — a sidebar então não exibe badge.
    unreadAlerts: badgeCount(results[0]),
    pendingApprovals: badgeCount(results[1]),
    openIncidents: badgeCount(results[2]),
    countsUnavailable: results.some((r) => r.isError),
    refetchCounts,
  };
}
