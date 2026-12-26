/**
 * Guarda das edges que so o agendador pode executar.
 *
 * DT-04: `check-driver-alerts`, `escalate-alerts` e `bitrix24-process-queue`
 * estavam publicadas com `verify_jwt = false` em producao (projeto
 * iecgydonctmabiijadsf, conferido em 2026-12-11). Sem token nenhum o gateway
 * do Supabase deixava a chamada passar, entao qualquer anonimo com a URL
 * conseguia disparar o worker: flood de notificacoes, drenagem da fila do
 * Bitrix e escalonamento em massa.
 *
 * O pg_cron ja chama essas edges por `public.invoke_edge`
 * (supabase/migrations/20261128150000_cron_invoke_edge_vault.sql), que envia
 * `Authorization: Bearer <vault.dispatcher_key>`. A chave precisa existir
 * tambem como secret do projeto - `DISPATCHER_KEY` - para a edge comparar.
 * `isServiceRoleCaller` mantem a chamada manual de operacao funcionando.
 */
import { isServiceRoleCaller } from "./auth.ts";
import { corsFor } from "./cors.ts";
import { buildErrorBody, DEFAULT_VERSION, ERROR_CODES, jsonResponse } from "./contract.ts";

/** Token do header `Authorization: Bearer ...`, ou null quando ausente/malformado. */
export function bearerToken(req: Request): string | null {
  const header = req.headers.get("Authorization");
  if (!header || !/^Bearer\s+/i.test(header)) return null;
  const token = header.replace(/^Bearer\s+/i, "").trim();
  return token.length > 0 ? token : null;
}

/**
 * `true` quando a chamada vem do agendador (chave do vault) ou do
 * service_role. Fail-closed: sem `DISPATCHER_KEY` no ambiente, so o
 * service_role passa.
 */
export async function isCronCaller(req: Request): Promise<boolean> {
  const expected = Deno.env.get("DISPATCHER_KEY") ?? "";
  if (expected) {
    const token = bearerToken(req);
    if (token && token === expected) return true;
  }
  return await isServiceRoleCaller(req);
}

/** 401 pronto quando a chamada nao vem do agendador; `null` quando pode seguir. */
export async function requireCronCaller(req: Request): Promise<Response | null> {
  if (await isCronCaller(req)) return null;
  // O codigo acompanha o status: era 401 carregando `code: "FORBIDDEN"` e texto
  // de 403, e o corpo saia cru (sem `fields`, sem `meta`, sem x-contract-version).
  return jsonResponse(
    buildErrorBody(
      ERROR_CODES.UNAUTHORIZED,
      "Chamada restrita ao agendador: DISPATCHER_KEY ou service_role.",
      [],
      DEFAULT_VERSION,
    ),
    401,
    { ...corsFor(req), "Content-Type": "application/json" },
    DEFAULT_VERSION,
  );
}