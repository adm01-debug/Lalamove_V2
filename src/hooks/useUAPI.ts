import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { uapi, type UAPIResponse, type UAPIUserData } from '@/lib/uapi-proxy';
import { uapiData } from '@/lib/lalamoveUapiPayload';
import { qk } from '@/lib/queryKeys';

export function useUAPIStatus() {
  return useQuery({
    queryKey: ['uapi', 'status'],
    // A edge `lalamove-uapi` responde `{ ok, session }` a partir de
    // `lalamove_uapi_sessions`. Antes o gateway mandava `status` para `cities`,
    // que não informa sessão alguma, e o card ficava "Desconectado" com a UAPI
    // respondendo.
    queryFn: () => uapi.getStatus(),
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
  });
}

export function useUAPITest() {
  return useQuery({
    queryKey: ['uapi', 'test'],
    queryFn: () => uapi.testConnection(),
    enabled: false,
  });
}

export function useUAPIUser() {
  return useQuery({
    queryKey: ['uapi', 'user'],
    queryFn: () => uapi.getUserInfo(),
    staleTime: 5 * 60_000,
    select: (data: UAPIResponse<UAPIUserData>) => uapiData<UAPIUserData>(data),
  });
}

/**
 * Etapa 208: o saldo tinha duas implementações com caches e nomes de campo
 * diferentes (`['uapi','wallet']` com `balanceCents/balanceFormatted` aqui, e
 * `['llm','wallet']` com `cents/formatted` em useLalamove.ts). A mesma conta
 * podia mostrar valores diferentes em duas telas. Ficou uma só — a de
 * `useLalamove`, que já respeita `isLalamoveConfigured()` e devolve o mesmo
 * `freshness` (o `balanceFormatted` virou `formatted`).
 *
 * `useUAPIStatus`/`useUAPIUser` continuam aqui: `getStatus` devolve o formato
 * `UAPISessionStatus` (`{ ok, session }`), que é o que `/settings/uapi` lê —
 * trocar por `useLalamoveStatus` (que devolve `{ v3, uapi }`) quebraria a tela.
 */
export { useWalletBalance } from './useLalamove';

export function useUAPIOrders(page = 1, size = 10, lastId = '') {
  return useQuery({
    queryKey: ['uapi', 'orders', page, size, lastId],
    queryFn: () => uapi.getOrders(page, size, lastId),
  });
}

export function useUpdateToken() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (params: { token: string; refreshToken: string }) =>
      uapi.updateToken(params.token, params.refreshToken),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.uapi.all() });
    },
  });
}

export function useUAPICall<T = unknown>(method: string, args?: unknown, extraParams?: Record<string, string>) {
  return useQuery({
    queryKey: ['uapi', 'call', method, args, extraParams],
    queryFn: () => uapi.call<T>(method, args, extraParams),
    enabled: !!method,
  });
}
