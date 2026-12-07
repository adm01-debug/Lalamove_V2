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
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";
import { clientIp, clientUserAgent } from "./request.ts";
import {
  DEFAULT_VERSION,
  jsonResponse,
  resolveContractVersion,
  type ContractVersion,
} from "../_shared/contract.ts";

const EMAIL = z.string().trim().toLowerCase().email().max(320);

const REQUEST = z.discriminatedUnion("action", [
  z.object({ action: z.literal("check"), email: EMAIL }),
  z.object({ action: z.literal("record"), email: EMAIL }),
  z.object({ action: z.literal("clear"), email: EMAIL }),
]);

export type LoginGuardAction = z.infer<typeof REQUEST>["action"];



// Etapa 35: o 200 também leva `x-contract-version`. `login-guard` roda com
// `verify_jwt=false`, então a versão vem do header quando o cliente manda.
const json = (body: unknown, status = 200, version: ContractVersion = DEFAULT_VERSION): Response =>
  jsonResponse(
    body,
    status,
    { "Content-Type": "application/json", "Cache-Control": "no-store" },
    version,
  );

const NO_LOCK = { is_locked: false, remaining_seconds: 0, attempt_count: 0 };

Deno.serve(async (req: Request): Promise<Response> => {
  const version = resolveContractVersion(req);
  if (req.method === "OPTIONS") return new Response(null, { status: 204 });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405, version);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return json({ error: "invalid_json" }, 400, version);
  }

  const parsed = REQUEST.safeParse(body);
  // 400 e não 422: o front só precisa saber que a chamada não valeu.
  if (!parsed.success) return json({ error: "invalid_request" }, 400, version);

  const { action, email } = parsed.data;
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
      return json({ error: "rpc_failed" }, 500, version);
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