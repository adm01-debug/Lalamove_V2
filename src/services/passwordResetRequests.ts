import { supabase } from '@/integrations/supabase/client';
import type { PasswordResetRequest } from '@/hooks/usePasswordResetActions';

type PasswordResetStatus = 'pending' | 'approved' | 'rejected';

async function countByStatus(status: PasswordResetStatus): Promise<number> {
  const { count, error } = await supabase
    .from('password_reset_requests')
    .select('*', { count: 'exact', head: true })
    .eq('status', status);
  if (error) throw error;
  return count ?? 0;
}

export async function countPasswordResetRequests(): Promise<Record<PasswordResetStatus, number>> {
  const [pending, approved, rejected] = await Promise.all([
    countByStatus('pending'),
    countByStatus('approved'),
    countByStatus('rejected'),
  ]);
  return { pending, approved, rejected };
}

export async function listPasswordResetRequests(params: {
  page: number;
  pageSize: number;
  status: string;
}): Promise<{ rows: PasswordResetRequest[]; count: number }> {
  const from = params.page * params.pageSize;
  let query = supabase
    .from('password_reset_requests')
    .select('*', { count: 'exact' })
    .order('requested_at', { ascending: false })
    .range(from, from + params.pageSize - 1);
  if (params.status !== 'all') query = query.eq('status', params.status);
  const { data, error, count } = await query;
  if (error) throw error;
  return { rows: (data ?? []) as PasswordResetRequest[], count: count ?? 0 };
}
