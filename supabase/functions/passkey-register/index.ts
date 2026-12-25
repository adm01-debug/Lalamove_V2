/**
 * A-FE-26: cadastro de passkey verificado no servidor.
 *
 * Antes o navegador criava a credencial e inseria em `user_passkeys` sozinho: o
 * desafio era gravado e apagado sem conferencia, e a chave publica nunca era
 * validada. Esta edge emite o desafio de cadastro amarrado ao usuario logado e,
 * na segunda chamada, confere atestado/desafio/origin/rpIdHash antes de gravar.
 *
 * O token do usuario e conferido aqui (nao ha RLS decidindo por nos): sem sessao
 * valida, `401`.
 */
<<<<<<< HEAD
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.89.0";
import { corsFor } from "../_shared/cors.ts";
import {
  jsonResponse,
=======
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.4";
import { corsFor } from "../_shared/cors.ts";
import {
>>>>>>> origin/claude/fix-lote-edge-front-261217-2145
  errorResponse,
  parseJsonBody,
  resolveContractVersion,
  validateContract,
} from "../_shared/contract.ts";
import { getSchema } from "../_shared/schemas.ts";
import { clientIp } from "../_shared/networkGuard.ts";
import {
  JANELA_DESAFIOS_SEGUNDOS,
  LIMITE_DESAFIOS_POR_IP,
  pedirDesafio,
} from "../passkey-login/limite.ts";
import { verifyRegistration } from "./verifyRegistration.ts";

function json(req: Request, body: unknown, status = 200): Response {
<<<<<<< HEAD
  return jsonResponse(body, status, { ...corsFor(req), "Content-Type": "application/json" }, resolveContractVersion(req));
=======
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsFor(req), "Content-Type": "application/json" },
  });
>>>>>>> origin/claude/fix-lote-edge-front-261217-2145
}

function randomChallenge(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Mesma regra do `passkey-login`: origin fixa quando configurada. */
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

function expectedRpId(origin: string): string {
  try {
    return new URL(origin).hostname;
  } catch {
    return "";
  }
}

interface Corpo {
  action?: "challenge" | "register";
  credentialId?: string;
  clientDataJSON?: string;
  attestationObject?: string;
  deviceType?: string;
  friendlyName?: string;
  transports?: unknown;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsFor(req) });
  }
  if (req.method !== "POST") {
    return json(req, { error: "Metodo nao permitido" }, 405);
  }

  try {
    const origin = expectedOrigin(req);
    const rpId = expectedRpId(origin);
    if (!origin || !rpId) {
      return json(req, { error: "Origin nao identificado" }, 400);
    }

    const auth = req.headers.get("Authorization") ?? "";
    const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
    if (!token) return json(req, { error: "Sessao ausente" }, 401);

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      { auth: { persistSession: false, autoRefreshToken: false } },
    );

    const { data: userData, error: userError } = await supabase.auth.getUser(token);
    const userId = userData?.user?.id;
    if (userError || !userId) {
      return json(req, { error: "Sessao invalida" }, 401);
    }

    const versao = resolveContractVersion(req);
    const lido = await parseJsonBody(req, versao);
    if (!lido.ok) return errorResponse(lido, corsFor(req));
    const validado = validateContract(
      getSchema("passkey-register", versao),
      lido.value,
      versao,
    );
    if (!validado.ok) return errorResponse(validado, corsFor(req));
    const corpo = validado.data as Corpo;

    if (corpo.action === "challenge") {
      // Mesmo limite por IP do login, mas o desafio sai marcado como
      // "registration" e amarrado ao usuario: so ele consegue cadastrar nele.
      const pedido = await pedirDesafio(
        (fn, args) => supabase.rpc(fn, args),
        req,
        randomChallenge,
        { tipo: "registration", userId },
      );
      if (pedido.status !== 200) {
        if (pedido.status === 500) {
          console.error("[passkey-register] challenge insert:", pedido.error);
        }
        return json(req, { error: pedido.error }, pedido.status);
      }
      return json(req, { challenge: pedido.challenge, rpId, origin, timeout: 60000 });
    }

    if (corpo.action === "register") {
      const { credentialId, clientDataJSON, attestationObject } = corpo;
      if (!credentialId || !clientDataJSON || !attestationObject) {
        return json(req, { error: "Atestado incompleto" }, 400);
      }

      // O desafio e o que esta em `clientDataJSON`; ele tem que ser o que esta
      // gravado para ESTE usuario, do tipo registration e ainda valido.
      let challengeDaCerimonia = "";
      try {
        const cd = JSON.parse(
          new TextDecoder().decode(
            Uint8Array.from(
              atob(clientDataJSON.replace(/-/g, "+").replace(/_/g, "/")),
              (c) => c.charCodeAt(0),
            ),
          ),
        ) as { challenge?: string };
        challengeDaCerimonia = cd.challenge ?? "";
      } catch {
        return json(req, { error: "clientDataJSON invalido" }, 400);
      }
      if (!challengeDaCerimonia) {
        return json(req, { error: "clientDataJSON sem challenge" }, 400);
      }

      const { data: linha, error: leituraErro } = await supabase
        .from("webauthn_challenges")
        .select("id, challenge, type, expires_at, user_id")
        .eq("challenge", challengeDaCerimonia)
        .maybeSingle();
      if (leituraErro) return json(req, { error: "Falha ao ler o desafio" }, 409);
      const desafio = linha as
        | { id: string; type: string; expires_at: string; user_id: string | null }
        | null;
      if (!desafio) return json(req, { error: "Desafio desconhecido" }, 401);
      if (desafio.type !== "registration") {
        return json(req, { error: "Desafio de tipo errado" }, 401);
      }
      if (desafio.user_id !== userId) {
        return json(req, { error: "Desafio de outro usuario" }, 403);
      }
      if (new Date(desafio.expires_at).getTime() < Date.now()) {
        return json(req, { error: "Desafio expirado" }, 401);
      }

      const confere = await verifyRegistration(
        { credentialId, clientDataJSON, attestationObject },
        challengeDaCerimonia,
        origin,
        rpId,
      );
      if (!confere.ok) return json(req, { error: confere.error }, confere.status);

      const { data: existente } = await supabase
        .from("user_passkeys")
        .select("id, user_id")
        .eq("credential_id", credentialId)
        .maybeSingle();
      if (existente) {
        return json(req, { error: "Este dispositivo ja esta registrado" }, 409);
      }

      const { error: gravaErro } = await supabase.from("user_passkeys").insert({
        user_id: userId,
        credential_id: confere.credentialId,
        public_key: confere.publicKey,
        counter: confere.counter,
        device_type: corpo.deviceType ?? null,
        transports: Array.isArray(corpo.transports) ? corpo.transports : [],
        friendly_name: corpo.friendlyName ?? corpo.deviceType ?? null,
        backed_up: false,
      });
      if (gravaErro) {
        console.error("[passkey-register] insert:", gravaErro.message);
        return json(req, { error: "Falha ao salvar a passkey" }, 500);
      }

      // Desafio de uso unico: some depois de conferir, e nao antes.
      await supabase.from("webauthn_challenges").delete().eq("id", desafio.id);

      return json(req, { credentialId: confere.credentialId });
    }

    return json(req, { error: "Acao desconhecida" }, 400);
  } catch (error) {
    console.error("[passkey-register] Error:", error);
    return json(req, { error: "Internal server error" }, 500);
  }
});