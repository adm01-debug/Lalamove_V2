/**
 * Etapa 183: prazo em chamada de terceiro.
 *
 * Sem `signal`, um provedor que aceita a conexao e nunca responde prende a
 * invocacao ate o limite de parede da plataforma — e, onde existe retry, cada
 * tentativa pendura de novo. Um wrapper em volta do `fetch` cobre todos os
 * pontos de uma vez, sem repetir `AbortSignal.timeout` em cada metodo.
 */

/** Geocoding, autocomplete, Places, Static Maps e notificacao. */
export const TIMEOUT_CURTO_MS = 10_000;
/** Rotas, matrix, snap, criacao de pedido, chamadas ao Bitrix. */
export const TIMEOUT_MEDIO_MS = 25_000;
/** Inferencia de IA (route-analyzer). */
export const TIMEOUT_LONGO_MS = 60_000;
/** Lotes legitimos (matrix com centenas de elementos, geocode-batch de 50). */
export const TIMEOUT_LOTE_MS = 120_000;

/**
 * Devolve um `fetch` que aborta em `timeoutMs`. Um `signal` ja presente no
 * `init` continua valendo: os dois abortam (AbortSignal.any), entao um timeout
 * de prazo curto nao anula o cancelamento do chamador nem vice-versa.
 */
export function comPrazo(fetchFn: typeof fetch, timeoutMs: number): typeof fetch {
  return ((input: RequestInfo | URL, init?: RequestInit) => {
    const prazo = AbortSignal.timeout(timeoutMs);
    const signal = init?.signal ? AbortSignal.any([init.signal, prazo]) : prazo;
    return fetchFn(input, { ...init, signal });
  }) as typeof fetch;
}

/** Diferencia prazo estourado de erro de rede — a mensagem vai para o log e para o 502. */
export function ehTimeout(err: unknown): boolean {
  return err instanceof DOMException
    ? err.name === "TimeoutError" || err.name === "AbortError"
    : Boolean((err as { name?: string } | null)?.name?.match(/Timeout|Abort/));
}
