import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { lalamove, type LalamoveStatusResponse, type LalamoveApiResponse, type LalamoveWalletHistoryResponse } from '@/lib/lalamove-api';
import { parseServiceAreas, parseSnapshotMeta, parseVehicles, parseWallet, parseWalletFlow, uapiData, type LalamoveRawResponse } from '@/lib/lalamoveUapiPayload';
import { useLalamoveConfigured } from '@/hooks/useLalamoveConfig';
import { uapi } from '@/lib/uapi-proxy';
import { qk } from '@/lib/queryKeys';

// ── Status & Test ──

/**
 * Monta o status que as telas leem a partir das chamadas reais de cada canal.
 *
 * v3 lista cidades; a UAPI responde o usuário logado. O estado da sessão vem da
 * action `status` (lê `lalamove_uapi_sessions` e avalia a expiração), porque o
 * perfil pode ser servido de snapshot antigo e não prova token válido. Antes o
 * gateway mandava `status` para `cities`, que nunca devolveu o objeto
 * `{v3, uapi}` esperado aqui — daí os cards mostrarem "Erro"/"Token Expirado"
 * com a API respondendo.
 */
export function buildLalamoveStatus(
  v3: PromiseSettledResult<unknown>,
  uapi: PromiseSettledResult<unknown>,
  session?: PromiseSettledResult<{ ok?: boolean; session?: { is_active?: boolean } }>,
): LalamoveStatusResponse {
  const user =
    uapi.status === 'fulfilled'
      ? uapiData<{ email?: string }>(uapi.value as LalamoveRawResponse)
      : undefined;
  const username = typeof user?.email === 'string' && user.email ? user.email : undefined;
  // O perfil pode vir do snapshot do robô (`_meta.servedFromSnapshot`), que é
  // cópia antiga: servir cópia não prova que o token ainda vale. Quem responde
  // pelo estado cadastrado é a action `status`, que avalia a expiração.
  // Sem ela (chamadas antigas/testes), snapshot deixa de contar como conectado.
  const fromSnapshot =
    uapi.status === 'fulfilled' &&
    (uapi.value as { _meta?: { servedFromSnapshot?: boolean } } | null)?._meta
      ?.servedFromSnapshot === true;
  const sessionOk = session?.status === 'fulfilled'
    ? session.value?.session?.is_active === true
    : undefined;
  const uapiOk = sessionOk ?? (uapi.status === 'fulfilled' && uapi.value != null && !fromSnapshot);
  return {
    v3: { ok: v3.status === 'fulfilled' && v3.value != null },
    uapi: {
      ok: uapiOk,
      ...(username ? { username } : {}),
    },
  };
}

export function useLalamoveStatus() {
  // Item 554: estado vem do servidor, nao do localStorage.
  const configurada = useLalamoveConfigured();
  return useQuery<LalamoveStatusResponse>({
    queryKey: ['llm', 'status'],
    queryFn: async () => {
      const [v3Res, uapiRes, sessionRes] = await Promise.allSettled([
        lalamove.cities(),
        lalamove.user(),
        uapi.getStatus(),
      ]);
      return buildLalamoveStatus(v3Res, uapiRes, sessionRes);
    },
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
    enabled: configurada,
    retry: false,
  });
}

// ── UAPI: Wallet & User ──

export function useWallet() {
  // Item 554: estado vem do servidor, nao do localStorage.
  const configurada = useLalamoveConfigured();
  return useQuery({
    queryKey: ['llm', 'wallet'],
    queryFn: lalamove.wallet,
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
    enabled: configurada,
    retry: false,
    select: (d: LalamoveApiResponse) => ({ ...parseWallet(d), freshness: parseSnapshotMeta(d) }),
  });
}

export function useLalamoveUser() {
  // Item 554: estado vem do servidor, nao do localStorage.
  const configurada = useLalamoveConfigured();
  return useQuery({
    queryKey: ['llm', 'user'],
    queryFn: lalamove.user,
    staleTime: 5 * 60_000,
    enabled: configurada,
    retry: false,
    select: (d: LalamoveApiResponse) => uapiData<Record<string, unknown>>(d),
  });
}

export function useVehicles() {
  // Item 554: estado vem do servidor, nao do localStorage.
  const configurada = useLalamoveConfigured();
  return useQuery({
    queryKey: ['llm', 'vehicles'],
    queryFn: lalamove.vehicles,
    staleTime: 24 * 60 * 60_000, // 24h
    enabled: configurada,
    retry: false,
    select: (d: LalamoveApiResponse) => parseVehicles(d),
  });
}

export function useServiceAreas() {
  // Item 554: estado vem do servidor, nao do localStorage.
  const configurada = useLalamoveConfigured();
  return useQuery({
    queryKey: ['llm', 'service-areas'],
    queryFn: lalamove.serviceAreas,
    staleTime: 24 * 60 * 60_000,
    enabled: configurada,
    retry: false,
    select: (d: LalamoveApiResponse) => parseServiceAreas(d),
  });
}

// ── V3: Cities ──

// ── Credentials ──

export function useUpdateUapiToken() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (params: { token: string; refreshToken: string }) =>
      lalamove.updateUapiToken(params.token, params.refreshToken),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.llm.all() }),
  });
}

export function useV3KeysStatus() {
  return useQuery({
    queryKey: ['llm', 'v3-keys-status'],
    queryFn: () => lalamove.v3KeysStatus(),
    // Só existe um estado por deploy: as chaves vêm dos secrets do projeto.
    staleTime: 5 * 60 * 1000,
    retry: 1,
  });
}

// ── Token Refresh ──

export function useRefreshUapiToken() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => lalamove.refreshToken(),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.llm.all() }),
  });
}

// ── Wallet History ──

export function useWalletHistory(page = 1) {
  // Item 554: estado vem do servidor, nao do localStorage.
  const configurada = useLalamoveConfigured();
  return useQuery({
    queryKey: ['llm', 'wallet-history', page],
    queryFn: () => lalamove.walletHistory(String(page)) as Promise<LalamoveWalletHistoryResponse>,
    staleTime: 60_000,
    enabled: configurada,
    retry: false,
    select: (d: LalamoveWalletHistoryResponse) => parseWalletFlow(d),
  });
}

// ── Ação nomeada da integração (item 79) ──
// A antiga passagem genérica (`action: 'v3'` com caminho livre) voltava 501:
// sem o proxy externo, o gateway só atende as ações nomeadas.

export function useLalamoveActionMutation() {
  return useMutation({
    mutationFn: ({ acao, params, corpo }: { acao: string; params?: Record<string, string>; corpo?: unknown }) =>
      lalamove.executarAcao(acao, params, corpo),
  });
}

// ── Re-export old names for backward compat ──
export { useWallet as useWalletBalance };
export { useLalamoveStatus as useUAPIStatus };
export { useLalamoveUser as useUAPIUser };