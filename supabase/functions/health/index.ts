// ============================================================================
// health — endereco publico de "estou vivo" para monitor externo (GET/HEAD).
//
// Responde 200 se a edge consegue consultar o banco e 503 se nao. Publica
// (`verify_jwt = false`), entao a resposta nao leva versao, dado nem o erro
// interno (que so vai para o log), e o banco e consultado no maximo uma vez a
// cada CACHE_TTL_MS por instancia.
// ============================================================================

import { createClient } from "npm:@supabase/supabase-js@2";
import { buildErrorBody, ERROR_CODES, jsonResponse } from "../_shared/contract.ts";
import { CACHE_TTL_MS, criarSonda } from "./probe.ts";

const PRAZO_CONSULTA_MS = 3_000;

const sonda = criarSonda(async () => {
  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
  const { error } = await supabase
    .from("geo_settings")
    .select("function")
    .limit(1)
    .abortSignal(AbortSignal.timeout(PRAZO_CONSULTA_MS));
  if (error) console.error(`[health] banco: ${error.code || "?"} ${error.message}`);
  return !error;
});

const HEADERS = { "Cache-Control": `public, max-age=${CACHE_TTL_MS / 1000}` };

const erro = (message: string, status: number, code: typeof ERROR_CODES[keyof typeof ERROR_CODES]) =>
  jsonResponse(buildErrorBody(code, message, [], "v2"), status, HEADERS);

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204 });
  if (req.method !== "GET" && req.method !== "HEAD") {
    return erro("Use GET.", 405, ERROR_CODES.INVALID_REQUEST);
  }

  if (await sonda()) return jsonResponse({ status: "ok" }, 200, HEADERS);
  return erro("indisponivel", 503, ERROR_CODES.INTERNAL_ERROR);
});
