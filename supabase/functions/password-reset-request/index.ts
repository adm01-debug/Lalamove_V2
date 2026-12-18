// ============================================================================
// password-reset-request — produtor da fila de aprovação de reset de senha.
//
// O fluxo "Esqueci minha senha" rodava só com `auth.resetPasswordForEmail`,
// que não grava em `password_reset_requests`. A tela /password-reset-approvals
// lia essa tabela e sempre mostrava lista vazia: o controle de aprovação
// existia na UI, mas nunca era acionado. A policy de INSERT da tabela exige
// sessão (`TO authenticated` com `user_email = auth.uid()`), então o pedido
// pré-login não tinha como entrar.
//
// Esta function é pública (`verify_jwt = false`) porque quem pede o reset não
// tem sessão. Grava com service_role, mas:
//  - responde SEMPRE a mesma coisa, exista ou não o e-mail (sem enumeração);
//  - limita por IP e por e-mail, em memória, antes de tocar no banco;
//  - nunca ecoa o e-mail recebido e não registra o endereço no log;
//  - não dispara e-mail: quem envia é o admin ao aprovar
//    (usePasswordResetActions.ts:43-47).
// ============================================================================

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { corsFor } from "../_shared/cors.ts";
import {
  jsonResponse,
  errorResponse,
  parseJsonBody,
  resolveContractVersion,
  validateContract,
} from "../_shared/contract.ts";
import { contractSchemaResponse } from "../_shared/describe.ts";
import { getSchema } from "../_shared/schemas.ts";
import { trackContractUsage } from "../_shared/telemetry.ts";
import {
  clientIp,
  createLimiter,
  MAX_EMAIL_PER_WINDOW,
  MAX_IP_PER_WINDOW,
  normalizeEmail,
  WINDOW_MS,
} from "./rules.ts";

const acceptIp = createLimiter(MAX_IP_PER_WINDOW, WINDOW_MS);
const acceptEmail = createLimiter(MAX_EMAIL_PER_WINDOW, WINDOW_MS);

// Mesma resposta em todos os caminhos que já passaram do formato: o operador
// não descobre, por tempo nem por mensagem, se o e-mail tem cadastro.
const accepted = (cors: Record<string, string>, version: ReturnType<typeof resolveContractVersion>): Response =>
  jsonResponse({ accepted: true }, 202, { ...cors, "Content-Type": "application/json" }, version);

Deno.serve(async (req: Request): Promise<Response> => {
  // CORS decidido por requisição (etapa 058): a constante fixa ecoava só a
  // primeira origem e quebrava o preview da Vercel.
  const cors = corsFor(req);

  const contractRes = contractSchemaResponse(req, "password-reset-request");
  if (contractRes) return contractRes;

  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return new Response(null, { status: 405, headers: cors });

  const ip = clientIp(req.headers);

  const version = resolveContractVersion(req);
  trackContractUsage("password-reset-request", version);

  const parsedBody = await parseJsonBody(req, version);
  if (!parsedBody.ok) return errorResponse(parsedBody, cors);

  const validation = validateContract(
    getSchema("password-reset-request", version),
    parsedBody.value,
    version,
  );
  if (!validation.ok) return errorResponse(validation, cors);

  // O schema já normaliza (trim + lowercase); o `normalizeEmail` continua
  // como rede de segurança do que é gravado e contado no rate limit.
  const email = normalizeEmail((validation.data as { email: string }).email);
  if (!email) {
    return jsonResponse({ error: "E-mail inválido" }, 400, { ...cors, "Content-Type": "application/json" }, resolveContractVersion(req));
  }

  if ((ip && !acceptIp(ip)) || !acceptEmail(email)) {
    // 429 só depois do formato válido, então também não revela cadastro.
    return jsonResponse({ error: "Muitas solicitações. Tente novamente mais tarde." }, 429, { ...cors, "Content-Type": "application/json" }, resolveContractVersion(req));
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    // E-mail sem cadastro não gera linha: a fila é para quem realmente pode
    // ter a senha trocada, e o admin não vê pedido impossível.
    const { data: exists, error: lookupError } = await supabase.rpc("email_has_account", {
      p_email: email,
    });
    if (lookupError) {
      console.error("[password-reset-request] falha ao checar cadastro:", lookupError.message);
      return accepted(cors, resolveContractVersion(req));
    }
    if (!exists) return accepted(cors, resolveContractVersion(req));

    // Um pedido pendente por e-mail: abrir a tela várias vezes não enche a
    // fila do administrador com duplicatas.
    const { data: pending, error: pendingError } = await supabase
      .from("password_reset_requests")
      .select("id")
      .eq("user_email", email)
      .eq("status", "pending")
      .gt("expires_at", new Date().toISOString())
      .limit(1);

    if (pendingError) {
      console.error("[password-reset-request] falha ao consultar pendentes:", pendingError.message);
      return accepted(cors, resolveContractVersion(req));
    }
    if (pending && pending.length > 0) return accepted(cors, resolveContractVersion(req));

    const { error: insertError } = await supabase.from("password_reset_requests").insert({
      user_email: email,
      ip_address: ip,
      user_agent: req.headers.get("user-agent")?.slice(0, 500) ?? null,
    });

    if (insertError) {
      console.error("[password-reset-request] falha ao inserir pedido:", insertError.message);
    }
  } catch (err) {
    console.error("[password-reset-request] erro inesperado:", err instanceof Error ? err.message : err);
  }

  return accepted(cors, resolveContractVersion(req));
});
