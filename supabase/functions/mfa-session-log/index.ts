// ============================================================================
// mfa-session-log — grava a sessao MFA verificada na trilha de auditoria.
//
// A trilha `public.mfa_sessions` estava vazia desde sempre (etapa 096): a funcao
// `log_mfa_session()` foi escrita para um shape de tabela que nunca existiu em
// producao, nenhum trigger a chamava e o INSERT dela falhava com 42703/23502.
// Sem chamador, consertar o INSERT nao produziria registro nenhum.
//
// O chamador e esta edge, acionada pelo front logo depois de o usuario confirmar
// o codigo TOTP. O usuario nao escolhe nada: o `user_id` vem do JWT verificado e
// o IP/user-agent vem do header — o corpo so diz se a verificacao deu certo.
// Assim a linha gravada nao pode ser forjada (o front nao escolhe de quem e a
// sessao nem de onde veio).
// ============================================================================

import { createClient } from "npm:@supabase/supabase-js@2";
import { clientIp } from "../login-guard/request.ts";
import { aalFromClaim } from "./aal.ts";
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
import { contractSchemaResponse } from "../_shared/describe.ts";
import { corsFor } from "../_shared/cors.ts";
import { getSchema } from "../_shared/schemas.ts";
import { trackContractUsage } from "../_shared/telemetry.ts";

// Etapa 35: o 200 também leva `x-contract-version`. `login-guard` roda com
// `verify_jwt=false`, então a versão vem do header quando o cliente manda.
const json = (body: unknown, status = 200, version: ContractVersion = DEFAULT_VERSION): Response =>
  jsonResponse(
    body,
    status,
    { "Content-Type": "application/json", "Cache-Control": "no-store" },
    version,
  );


Deno.serve(async (req: Request): Promise<Response> => {
  const contractRes = contractSchemaResponse(req, "mfa-session-log");
  if (contractRes) return contractRes;
  const version = resolveContractVersion(req);
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsFor(req) });
  }
  if (req.method !== "POST") {
    return json(
      buildErrorBody(ERROR_CODES.INVALID_REQUEST, "Metodo nao permitido.", [], version),
      405,
      version,
    );
  }

  const authHeader = req.headers.get("Authorization") ?? "";
  if (!authHeader.startsWith("Bearer ")) {
    return json(
      buildErrorBody(ERROR_CODES.UNAUTHORIZED, "Autenticacao obrigatoria.", [], version),
      401,
      version,
    );
  }

  // Contrato de entrada: corpo opcional (a edge nao le campo nenhum), mas corpo
  // com tipo errado responde 422 no formato unico em vez de ser ignorado.
  trackContractUsage("mfa-session-log", version);
  const parsedBody = await parseJsonBody(req, version);
  if (!parsedBody.ok) return errorResponse(parsedBody, { "Cache-Control": "no-store" });
  const contract = validateContract(
    getSchema("mfa-session-log", version),
    parsedBody.value,
    version,
  );
  if (!contract.ok) return errorResponse(contract, { "Cache-Control": "no-store" });

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );

  // getUser valida a assinatura: nada de `decode` do JWT sem conferir.
  const { data: auth, error: authError } = await supabase.auth.getUser(
    authHeader.slice("Bearer ".length),
  );
  if (authError || !auth?.user) {
    return json(
      buildErrorBody(ERROR_CODES.UNAUTHORIZED, "Autenticacao obrigatoria.", [], version),
      401,
      version,
    );
  }

  const token = authHeader.slice("Bearer ".length);
  let aalClaim: string | undefined;
  try {
    aalClaim = JSON.parse(atob(token.split(".")[1] ?? ""))?.aal;
  } catch {
    aalClaim = undefined;
  }

  const { data, error } = await supabase
    .from("mfa_sessions")
    .insert({
      user_id: auth.user.id,
      aal_level: aalFromClaim(aalClaim),
      verified: true,
      verified_at: new Date().toISOString(),
      ip_address: clientIp(req.headers),
      user_agent: (req.headers.get("user-agent") ?? "").slice(0, 400) || null,
    })
    .select("id")
    .single();

  if (error) {
    // 409 e nao 500 quando a tabela ainda nao tem a coluna aal_level (migration
    // da etapa 096 fora do ar): o login ja aconteceu, o registro e secundario.
    const pendente = error.code === "42703" || error.code === "23502";
    console.error(`[mfa_session_log] insert falhou: ${error.code ?? ""} ${error.message}`);
    return json({ ok: false, pending_migration: pendente }, pendente ? 202 : 500, version);
  }

  return json({ ok: true, id: data.id }, 200, version);
});