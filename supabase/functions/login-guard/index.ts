// ============================================================================
// login-guard — o único lugar onde o IP do login existe.
//
// As RPCs `check_login_lockout_v2` / `record_failed_login_v2` aceitam
// `p_ip_address`, mas o navegador não tem como saber o próprio IP público: o
// front passava `undefined` nos dois parâmetros, então o freio de 20 tentativas
// por IP e a detecção de "mesmo IP, muitos e-mails" nunca disparavam (etapa 123).
//
// A regra é: IP só vem do header `x-forwarded-for`, que é escrito pelo proxy do
// Supabase. Valor vindo do corpo é IGNORADO de propósito — quem escolhe o IP
// escolhe qual IP será bloqueado, e isso não pode ficar na mão do atacante.
//
// É pública por natureza (`verify_jwt = false`): é chamada enquanto o usuário
// ainda tenta entrar. O que ela devolve não expõe nada (bloqueado? quantos
// segundos?), e todo o resto quem decide são as RPCs com SECURITY DEFINER.
// ============================================================================

import { createClient } from "npm:@supabase/supabase-js@2";
import { clientIp, clientUserAgent } from "./request.ts";
import {
  buildErrorBody,
  DEFAULT_VERSION,
  ERROR_CODES,
  errorResponse,
  jsonResponse,
  parseJsonBody,
  resolveContractVersion,
  validateContract,
  type ContractVersion,
} from "../_shared/contract.ts";
import { getSchema } from "../_shared/schemas.ts";
import { corsFor } from "../_shared/cors.ts";
import { contractSchemaResponse } from "../_shared/describe.ts";

export type LoginGuardAction = "check" | "record" | "clear";



const NO_LOCK = { is_locked: false, remaining_seconds: 0, attempt_count: 0 };

Deno.serve(async (req: Request): Promise<Response> => {
  const contractRes = contractSchemaResponse(req, "login-guard");
  if (contractRes) return contractRes;
  // Etapa 058: sem `corsFor` o preflight saía sem `Access-Control-Allow-Origin`
  // próprio e o proxy do Supabase injetava `*` — qualquer site chamava a edge.
  const CORS = {
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
    ...corsFor(req),
  };

  // Etapa 35: o 200 também leva `x-contract-version`. `login-guard` roda com
  // `verify_jwt=false`, então a versão vem do header quando o cliente manda.
  const json = (body: unknown, status = 200, version: ContractVersion = DEFAULT_VERSION): Response =>
    jsonResponse(body, status, CORS, version);

  // Falha sempre no envelope unico do contrato, igual ao 422 da validacao.
  const erro = (
    code: typeof ERROR_CODES[keyof typeof ERROR_CODES],
    message: string,
    status: number,
    version: ContractVersion = DEFAULT_VERSION,
  ): Response => jsonResponse(buildErrorBody(code, message, [], version), status, CORS, version);

  const version = resolveContractVersion(req);
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: corsFor(req) });
  if (req.method !== "POST") return erro(ERROR_CODES.INVALID_REQUEST, "method_not_allowed", 405, version);

  // Etapa 44: o schema saiu daqui para o registro central (etapa 123 já o
  // tinha adicionado em `_shared/schemas.ts`, mas a edge seguia com a cópia
  // local e respondia 400 `{error}`, fora do formato único). Agora a falha é
  // 422 com `error.code`/`error.fields`, igual às outras edges.
  const parsedBody = await parseJsonBody(req, version);
  if (!parsedBody.ok) return errorResponse(parsedBody, CORS);

  const contract = validateContract(
    getSchema("login-guard", version),
    parsedBody.value,
    version,
  );
  if (!contract.ok) return errorResponse(contract, CORS);

  const { action, email } = contract.data as { action: LoginGuardAction; email: string };
  const ip = clientIp(req.headers);

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );

  if (action === "clear") {
    const { error } = await supabase.rpc("clear_login_attempts", { p_email: email });
    if (error) {
      console.error(`[login_guard] clear falhou: ${error.code ?? ""} ${error.message}`);
      return erro(ERROR_CODES.INTERNAL_ERROR, "rpc_failed", 500, version);
    }
    return json(NO_LOCK, 200, version);
  }

  if (action === "check") {
    const { data, error } = await supabase.rpc("check_login_lockout_v2", {
      p_email: email,
      p_ip_address: ip,
    });
    if (error) {
      console.error(`[login_guard] check falhou: ${error.code ?? ""} ${error.message}`);
      // Falha aberta e explícita: se o banco não responde, o login segue pelo
      // Auth do Supabase; travar todo mundo por erro de leitura seria pior.
      return json({ ...NO_LOCK, degraded: true }, 200, version);
    }
    return json(data?.[0] ?? NO_LOCK, 200, version);
  }

  const { data, error } = await supabase.rpc("record_failed_login_v2", {
    p_email: email,
    p_ip_address: ip,
    p_user_agent: clientUserAgent(req.headers),
  });
  if (error) {
    console.error(`[login_guard] record falhou: ${error.code ?? ""} ${error.message}`);
    return json({ ...NO_LOCK, degraded: true }, 200, version);
  }
  return json(data?.[0] ?? NO_LOCK, 200, version);
});