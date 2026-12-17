import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import {
  errorResponse,
  parseJsonBody,
  resolveContractVersion,
  jsonResponse,
  validateContract,
} from "../_shared/contract.ts";
import { getSchema } from "../_shared/schemas.ts";
import { trackContractUsage } from "../_shared/telemetry.ts";
import { type AuthenticatorAssertion, type PasskeyClient, verifyAssertion } from "./verify.ts";
import { pedirDesafio } from "./limite.ts";

const allowedOrigins =
  Deno.env.get("ALLOWED_ORIGINS")?.split(",").map((o) => o.trim()).filter(
    Boolean,
  ) ?? [];
import { corsFor } from "../_shared/cors.ts";
import { contractSchemaResponse } from "../_shared/describe.ts";

// Etapa 35: o 200 também leva `x-contract-version`.
const json = (req: Request, body: unknown, status = 200) =>
  jsonResponse(
    body,
    status,
    { ...corsFor(req), "Content-Type": "application/json" },
    resolveContractVersion(req),
  );

/**
 * Origin/rpId esperados. Quando `PASSKEY_EXPECTED_ORIGIN` está definido, ele
 * manda (evita aceitar `Origin` forjado por script fora do navegador); senão
 * usamos o próprio Origin da requisição, que o navegador não deixa forjar.
 */
export function expectedOrigin(req: Request): string {
  const fixed = Deno.env.get("PASSKEY_EXPECTED_ORIGIN");
  if (fixed) return fixed.replace(/\/$/, "");
  const origin = req.headers.get("origin");
  if (origin) return origin.replace(/\/$/, "");
  const referer = req.headers.get("referer");
  if (!referer) return "";
  try {
    return new URL(referer).origin;
  } catch {
    return "";
  }
}

export function expectedRpId(origin: string): string {
  try {
    return new URL(origin).hostname;
  } catch {
    return "";
  }
}

function randomChallenge(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

serve(async (req) => {
  const contractRes = contractSchemaResponse(req, "passkey-login");
  if (contractRes) return contractRes;
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsFor(req) });
  }

  try {
    const version = resolveContractVersion(req);
    trackContractUsage("passkey-login", version);
    const parsedBody = await parseJsonBody(req, version);
    if (!parsedBody.ok) return errorResponse(parsedBody, corsFor(req));

    const validation = validateContract(
      getSchema("passkey-login", version),
      parsedBody.value,
      version,
    );
    if (!validation.ok) return errorResponse(validation, corsFor(req));

    const origin = expectedOrigin(req);
    const rpId = expectedRpId(origin);
    if (!origin || !rpId) {
      return json(req, { error: "Origin nao identificado" }, 400);
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      { auth: { persistSession: false, autoRefreshToken: false } },
    );

    const body = validation.data as
      | { action: "challenge" }
      | ({ action: "login" } & AuthenticatorAssertion);

    if (body.action === "challenge") {
      // Item 770: a gravacao passa pela RPC que conta os pedidos por IP; o
      // insert direto deixava qualquer um inflar `webauthn_challenges`.
      const pedido = await pedirDesafio(
        (fn, args) => supabase.rpc(fn, args),
        req,
        randomChallenge,
      );
      if (pedido.status !== 200) {
        if (pedido.status === 500) {
          console.error("[passkey-login] challenge insert:", pedido.error);
        }
        return json(req, { error: pedido.error }, pedido.status);
      }
      return json(req, {
        challenge: pedido.challenge,
        rpId,
        origin,
        timeout: 60000,
      });
    }

    // O client tipado do Supabase é profundo demais para inferência contra a
    // interface estreita usada pela verificação; o cast é só de forma.
    const result = await verifyAssertion(
      body,
      origin,
      rpId,
      supabase as unknown as PasskeyClient,
    );
    if (!result.ok) return json(req, { error: result.error }, result.status);

    // Só depois de a assinatura conferir: emite um token de uso único que o
    // cliente troca por sessão com `verifyOtp({ type: "magiclink" })`.
    const { data: userData, error: userError } = await supabase.auth.admin
      .getUserById(result.userId);
    const email = userData?.user?.email;
    if (userError || !email) {
      return json(req, { error: "Usuario sem e-mail para sessao" }, 409);
    }

    const { data: linkData, error: linkError } = await supabase.auth.admin
      .generateLink({
        type: "magiclink",
        email,
      });
    const token = linkData?.properties?.hashed_token;
    if (linkError || !token) {
      console.error("[passkey-login] generateLink:", linkError?.message);
      return json(req, { error: "Falha ao emitir a sessao" }, 500);
    }

    return json(req, { token, userId: result.userId, email });
  } catch (error) {
    console.error("[passkey-login] Error:", error);
    return json(req, { error: "Internal server error" }, 500);
  }
});
