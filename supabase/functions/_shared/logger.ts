import { AsyncLocalStorage } from "node:async_hooks";

let isDevCache: boolean | undefined;
function isDev(): boolean {
  if (isDevCache === undefined) {
    try {
      isDevCache = Deno.env.get('ENVIRONMENT') === 'development' || Deno.env.get('SUPABASE_URL')?.includes('localhost');
    } catch {
      isDevCache = false;
    }
  }
  return isDevCache === true;
}

/**
 * AT-14 - correlacao request-id ponta a ponta.
 *
 * O `x-request-id` que entra pela borda (front -> `lalamove-api`) tem de
 * percorrer tambem as edges chamadas uma pela outra (webhook -> fila ->
 * job-worker -> send-notification). O `Deno.serve` roda cada requisicao numa
 * tarefa propria, entao o binding de contexto assincrono abaixo isola o valor
 * por requisicao — uma requisicao concorrente nunca herda o id da outra.
 */
const contextoDoRequest = new AsyncLocalStorage<string>();

/** Roda `fn` com `requestId` no contexto de log. Id vazio nao vincula nada. */
export function comRequestId<T>(requestId: string | undefined, fn: () => T): T {
  return requestId ? contextoDoRequest.run(requestId, fn) : fn();
}

/** Request-id do contexto atual, se houver — usado para propagar a chamada seguinte. */
export function requestIdAtual(): string | undefined {
  return contextoDoRequest.getStore();
}

/** Prefixo dos logs: `rid=<id> ` quando ha correlacao. */
function prefixo(): string {
  const rid = contextoDoRequest.getStore();
  return rid ? `rid=${rid} ` : '';
}

export const logger = {
  log: (...args: unknown[]) => {
    if (isDev()) console.log(prefixo(), ...args);
  },
  warn: (...args: unknown[]) => {
    if (isDev()) console.warn(prefixo(), ...args);
  },
  error: (...args: unknown[]) => {
    // Errors are always logged
    console.error(prefixo(), ...args);
  },
  info: (...args: unknown[]) => {
    if (isDev()) console.info(prefixo(), ...args);
  },
};
