/**
 * M-037: classifica a resposta da sonda `lalamove-api` (action `cities`) no estado
 * que o painel de saude mostra. Separado da edge para poder ser testado sem rede.
 *
 * 2xx -> ok | 401/403 -> credencial recusada | 429 -> quota | 5xx -> down
 * Qualquer outro 4xx (404/422) -> degraded: a Lalamove respondeu, mas nao como esperado.
 */
export function classifyLalamoveStatus(status: number): { status: 'ok' | 'degraded' | 'down'; message: string } {
  if (status >= 200 && status < 300) return { status: 'ok', message: 'API responding' };
  if (status === 401 || status === 403) return { status: 'degraded', message: `Credencial recusada (${status})` };
  if (status === 429) return { status: 'degraded', message: 'Quota da Lalamove esgotada (429)' };
  if (status >= 500) return { status: 'down', message: `Lalamove indisponivel (${status})` };
  return { status: 'degraded', message: `API returned ${status}` };
}
