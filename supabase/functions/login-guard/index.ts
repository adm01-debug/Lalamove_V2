// Etapa 123: o bloqueio por IP do login nunca era acionado.
//
// `useLoginLockout` chamava as RPCs v2 direto do navegador com
// `p_ip_address: undefined` — e nao podia ser diferente: o browser nao conhece
// o proprio IP publico e, se mandasse um, o atacante escolheria qual endereco
// bloquear. As RPCs ja estavam prontas para receber o IP (migration
// 20260109204414), so faltava o lado servidor que o entrega.
//
// Esta edge e esse lado: le o IP da PROPRIA requisicao (`clientIpFrom`, mesma
// leitura usada em new-device-alert), ignora qualquer `ipAddress` do corpo e
// chama check_login_lockout_v2 / record_failed_login_v2 com o valor real.
//
// A edge NAO autentica: quem chama e o formulario de login, antes de existir
// sessao. Por isso ela so expoe as duas acoes de lockout por e-mail/IP e nada
// da conta — o que ela devolve ja era devolvido pelas RPCs abertas a `anon`.

import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

import { corsFor } from "../_shared/cors.ts";
import {
  ERROR_CODES,
  buildErrorBody,
  errorResponse,
  jsonResponse,
  parseJsonBody,
  resolveContractVersion,
  validateContract,
} from "../_shared/contract.ts";
import { logger } from "../_shared/logger.ts";
import { getSchema } from "../_shared/schemas.ts";
import { trackContractUsage } from "../_shared/telemetry.ts";
import { clientIpFrom } from "../new-device-alert/client-ip.ts";

/** `user-agent` excessivamente longo nao entra na trilha de auditoria. */
const MAX_USER_AGENT = 512;

const handler = async (req: Request): Promise<Response> => {
  const headers = corsFor(req);
  if (req.method === "OPTIONS") {
    return new Response(null, { headers });
  }

  const version = resolveContractVersion(req);
  trackContractUsage("login-guard", version);

  const parsedBody = await parseJsonBody(req, version);
  if (!parsedBody.ok) {
    return errorResponse(parsedBody, headers);
  }

  const validation = validateContract(
    getSchema("login-guard", version),
    parsedBody.value,
    version,
  );
  if (!validation.ok) {
    return errorResponse(validation, headers);
  }

  const { action, email } = validation.data as {
    action: "check" | "record" | "clear";
    email: string;
  };

  // O IP NUNCA vem do corpo: e lido da requisicao. Sem IP confiavel — teste
  // local, chamada de outro servidor — seguimos com NULL, que e o
  // comportamento anterior (protecao por e-mail). Nunca inventamos endereco.
  const ipAddress = clientIpFrom(req);
  const userAgent = req.headers.get("user-agent")?.slice(0, MAX_USER_AGENT) ?? null;

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } },
  );

  // Detalhe do banco vai para o log; o cliente recebe corpo generico
  // (guarda de exposicao de erro: .message em 5xx e vazamento).
  const internalError = (rpc: string, detail: unknown) => {
    logger.error("login-guard: rpc falhou", rpc, detail);
    return jsonResponse(
      buildErrorBody(ERROR_CODES.INTERNAL_ERROR, "Nao foi possivel processar a tentativa de login.", [], version),
      500,
      headers,
      version,
    );
  };

  if (action === "clear") {
    const { error } = await supabase.rpc("clear_login_attempts", { p_email: email });
    if (error) return internalError("clear_login_attempts", error);
    return jsonResponse(null, 200, headers, version);
  }

  if (action === "check") {
    const { data, error } = await supabase.rpc("check_login_lockout_v2", {
      p_email: email,
      p_ip_address: ipAddress,
    });
    if (error) return internalError("check_login_lockout_v2", error);
    return jsonResponse(data?.[0] ?? null, 200, headers, version);
  }

  const { data, error } = await supabase.rpc("record_failed_login_v2", {
    p_email: email,
    p_ip_address: ipAddress,
    p_user_agent: userAgent,
  });
  if (error) return internalError("record_failed_login_v2", error);
  return jsonResponse(data?.[0] ?? null, 200, headers, version);
};

serve(handler);