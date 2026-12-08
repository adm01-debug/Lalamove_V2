import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { qk } from '@/lib/queryKeys';

export const RATE_LIMIT_PAGE_SIZE = 100;

// Etapa 252: o grafico de 24h precisava da janela inteira, nao de 100 linhas.
export const RATE_LIMIT_CHART_HOURS = 24;
export const RATE_LIMIT_CHART_MAX_ROWS = 5000;

export interface RateLimitPage {
  rows: RateLimitLog[];
  count: number;
  blockedCount: number;
}

// Etapa 177: paginas explicitas. O PostgREST corta no limite do projeto sem
// erro, entao o total e as bloqueadas vem de count exato, nunca do array.
async function fetchRateLimitLogs(page: number, pageSize: number): Promise<RateLimitPage> {
  const from = page * pageSize;
  const [rowsResult, blockedResult] = await Promise.all([
    supabase
      .from('rate_limit_logs')
      .select('*', { count: 'exact' })
      .order('created_at', { ascending: false })
      .range(from, from + pageSize - 1),
    supabase
      .from('rate_limit_logs')
      .select('*', { count: 'exact', head: true })
      .eq('blocked', true),
  ]);

  const firstError = rowsResult.error ?? blockedResult.error;
  if (firstError) throw firstError;

  return {
    rows: (rowsResult.data ?? []) as RateLimitLog[],
    count: rowsResult.count ?? 0,
    blockedCount: blockedResult.count ?? 0,
  };
}

// Etapa 252 (M-128): linhas das ultimas 24h para o grafico. Antes o grafico
// pegava `slice(0, 24)` da pagina — os 24 registros mais recentes, rotulados
// "ultimas 24 horas" — e lia `request_count` enquanto os KPIs liam linhas.
async function fetchRateLimitWindow(): Promise<RateLimitLog[]> {
  const inicio = new Date(Date.now() - RATE_LIMIT_CHART_HOURS * 3600 * 1000);
  const { data, error } = await supabase
    .from('rate_limit_logs')
    .select('created_at, request_count, blocked')
    .gte('created_at', inicio.toISOString())
    .order('created_at', { ascending: true })
    .limit(RATE_LIMIT_CHART_MAX_ROWS);
  if (error) throw error;
  return (data ?? []) as RateLimitLog[];
}

export interface RateLimitLog {
  id: string;
  ip_address: string;
  endpoint: string;
  user_id: string | null;
  request_count: number;
  window_start: string;
  window_end: string | null;
  blocked: boolean;
  user_agent: string | null;
  country_code: string | null;
  created_at: string;
}

export interface BlockedIP {
  id: string;
  ip_address: string;
  reason: string;
  blocked_by: string | null;
  blocked_at: string;
  expires_at: string | null;
  is_permanent: boolean;
  attempts_count: number;
  last_attempt_at: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface IPWhitelist {
  id: string;
  ip_address: string;
  cidr_range: string | null;
  description: string;
  added_by: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export function useRateLimiting() {
  const queryClient = useQueryClient();

  // Buscar logs de rate limit
  // Etapa 177: rate_limit_logs recebe uma linha por requisicao. A tela mostrava
  // os 500 mais recentes como "Total" e nao havia como chegar ao historico.
  const [page, setPage] = useState(0);
  const pageSize = RATE_LIMIT_PAGE_SIZE;

  const { data: logsPage, isLoading: logsLoading, isError: logsFailed, error: logsError, refetch: refetchLogs } = useQuery({
    queryKey: ['rate-limit-logs', page, pageSize],
    queryFn: () => fetchRateLimitLogs(page, pageSize),
  });
  const rateLimitLogs = logsPage?.rows;

  const { data: rateLimitWindow, isError: windowFailed } = useQuery({
    queryKey: ['rate-limit-window', RATE_LIMIT_CHART_HOURS],
    queryFn: fetchRateLimitWindow,
    refetchInterval: 60 * 1000,
  });

  // Buscar IPs bloqueados
  const { data: blockedIPs, isLoading: blockedLoading, isError: blockedFailed, error: blockedError, refetch: refetchBlocked } = useQuery({
    queryKey: qk.blockedIps.all(),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('blocked_ips')
        .select('attempts_count,blocked_at,blocked_by,created_at,expires_at,id,ip_address,is_permanent,last_attempt_at,metadata,reason')
        .order('blocked_at', { ascending: false });
      
      if (error) throw error;
      return data as BlockedIP[];
    },
  });

  // Buscar whitelist
  const { data: ipWhitelist, isLoading: whitelistLoading, isError: whitelistFailed, error: whitelistError, refetch: refetchWhitelist } = useQuery({
    queryKey: qk.ipWhitelist.all(),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('ip_whitelist')
        .select('added_by,cidr_range,created_at,description,id,ip_address,is_active,updated_at')
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      return data as IPWhitelist[];
    },
  });

  // Estatísticas: total e bloqueadas vem do count exato; IPs unicos vem da
  // pagina mais recente (indicador, nao total).
  const stats = {
    totalRequests: logsPage?.count ?? 0,
    blockedRequests: logsPage?.blockedCount ?? 0,
    uniqueIPs: new Set(rateLimitLogs?.map(l => l.ip_address)).size,
    activeBlockedIPs: blockedIPs?.filter(ip => 
      ip.is_permanent || (ip.expires_at && new Date(ip.expires_at) > new Date())
    ).length || 0,
    whitelistedIPs: ipWhitelist?.filter(ip => ip.is_active).length || 0,
  };

  // Bloquear IP
  const blockIPMutation = useMutation({
    mutationFn: async ({ 
      ipAddress, 
      reason, 
      isPermanent = false,
      expiresAt 
    }: { 
      ipAddress: string; 
      reason: string; 
      isPermanent?: boolean;
      expiresAt?: string;
    }) => {
      const { data, error } = await supabase
        .from('blocked_ips')
        .insert({
          ip_address: ipAddress,
          reason,
          is_permanent: isPermanent,
          expires_at: expiresAt,
        })
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: qk.blockedIps.all() });
      toast.success('IP bloqueado com sucesso');
    },
    onError: (error: Error) => {
      toast.error(`Erro ao bloquear IP: ${error.message}`);
    },
  });

  // Desbloquear IP
  const unblockIPMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('blocked_ips')
        .delete()
        .eq('id', id);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: qk.blockedIps.all() });
      toast.success('IP desbloqueado com sucesso');
    },
    onError: (error: Error) => {
      toast.error(`Erro ao desbloquear IP: ${error.message}`);
    },
  });

  // Adicionar à whitelist
  const addToWhitelistMutation = useMutation({
    mutationFn: async ({ 
      ipAddress, 
      description,
      cidrRange 
    }: { 
      ipAddress: string; 
      description: string;
      cidrRange?: string;
    }) => {
      const { data, error } = await supabase
        .from('ip_whitelist')
        .insert({
          ip_address: ipAddress,
          description,
          cidr_range: cidrRange,
        })
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: qk.ipWhitelist.all() });
      toast.success('IP adicionado à whitelist');
    },
    onError: (error: Error) => {
      toast.error(`Erro: ${error.message}`);
    },
  });

  // Remover da whitelist
  const removeFromWhitelistMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('ip_whitelist')
        .delete()
        .eq('id', id);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: qk.ipWhitelist.all() });
      toast.success('IP removido da whitelist');
    },
    onError: (error: Error) => {
      toast.error(`Erro: ${error.message}`);
    },
  });

  // Toggle whitelist status
  const toggleWhitelistMutation = useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) => {
      const { error } = await supabase
        .from('ip_whitelist')
        .update({ is_active: isActive })
        .eq('id', id);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: qk.ipWhitelist.all() });
    },
  });

  return {
    // Data
    rateLimitLogs,
    rateLimitWindow,
    logsPage,
    page,
    pageSize,
    setPage,
    blockedIPs,
    ipWhitelist,
    stats,
    isLoading: logsLoading || blockedLoading || whitelistLoading,
    isError: logsFailed || blockedFailed || whitelistFailed || windowFailed,
    error: logsError ?? blockedError ?? whitelistError,
    refetch: () => Promise.all([refetchLogs(), refetchBlocked(), refetchWhitelist()]),

    // Actions
    blockIP: blockIPMutation.mutate,
    isBlocking: blockIPMutation.isPending,
    unblockIP: unblockIPMutation.mutate,
    isUnblocking: unblockIPMutation.isPending,
    addToWhitelist: addToWhitelistMutation.mutate,
    isAddingToWhitelist: addToWhitelistMutation.isPending,
    removeFromWhitelist: removeFromWhitelistMutation.mutate,
    toggleWhitelist: toggleWhitelistMutation.mutate,
  };
}
