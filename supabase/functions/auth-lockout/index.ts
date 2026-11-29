// Lockout/rate-limit de login com o IP REAL do chamador (etapa 123 / M-044).
//
// Antes: useLoginLockout chamava as RPCs direto do navegador com
// p_ip_address: undefined, porque o browser nao conhece o proprio IP. O
// bloco por IP de check_login_lockout_v2 e record_failed_login_v2 (blocked_ips,
// limite de 20 tentativas/hora, deteccao de e-mail farming) nunca rodava -
// sobrava apenas o freio por e-mail.
//
// Agora o IP e lido da requisicao pelo servidor (clientIpFrom, mesma fonte da
// trilha de auditoria de new-device-alert) e repassado as RPCs. O corpo nao
// carrega IP: qualquer chamador direto so registraria o proprio endereco.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";
import { corsFor } from "../_shared/cors.ts";
import { clientIpFrom } from "../_shared/client-ip.ts";
import { logger } from "../_shared/logger.ts";

const json = (body: unknown, status: number, req: Request) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...corsFor(req) },
  });

interface Corpo {
  action?: "check" | "record" | "clear";
  email?: string;
  userAgent?: string;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsFor(req) });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405, req);

  let corpo: Corpo;
  try {
    corpo = await req.json();
  } catch {
    return json({ error: "JSON invalido" }, 400, req);
  }

  const action = corpo.action ?? "check";
  const email = (corpo.email ?? "").trim().toLowerCase();
  if (!EMAIL_RE.test(email) || email.length > 254) {
    return json({ error: "E-mail invalido" }, 400, req);
  }
  if (!["check", "record", "clear"].includes(action)) {
    return json({ error: "Acao invalida" }, 400, req);
  }

  const ip = clientIpFrom(req);
  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  if (action === "clear") {
    const { error } = await supabase.rpc("clear_login_attempts", { p_email: email });
    if (error) {
      logger.error("auth-lockout: falha ao limpar tentativas", error.message);
      return json({ error: "Falha ao limpar tentativas" }, 500, req);
    }
    return json({ is_locked: false, remaining_seconds: 0, attempt_count: 0 }, 200, req);
  }

  const rpc = action === "check" ? "check_login_lockout_v2" : "record_failed_login_v2";
  const args: Record<string, unknown> = { p_email: email, p_ip_address: ip };
  if (action === "record") {
    // O user-agent e util no rastro; nunca vem como IP.
    const ua = (corpo.userAgent ?? req.headers.get("user-agent") ?? "").slice(0, 512);
    args.p_user_agent = ua || null;
  }

  const { data, error } = await supabase.rpc(rpc, args);
  if (error) {
    logger.error("auth-lockout: falha em " + rpc, error.message);
    return json({ error: "Falha ao verificar limite de login" }, 500, req);
  }

  const linha = Array.isArray(data) ? data[0] : data;
  return json(
    {
      is_locked: linha?.is_locked ?? false,
      remaining_seconds: action === "check"
        ? (linha?.remaining_seconds ?? 0)
        : (linha?.lockout_seconds ?? 0),
      attempt_count: linha?.attempt_count ?? 0,
      is_ip_blocked: linha?.is_ip_blocked ?? false,
      block_reason: linha?.block_reason ?? null,
    },
    200,
    req,
  );
});
