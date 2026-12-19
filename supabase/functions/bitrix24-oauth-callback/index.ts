// Retorno do OAuth do Bitrix24 (etapa 280, achado M-142).
//
// MOTIVO: o Bitrix24 devolve o usuario com um GET de navegador, sem header
// `Authorization`. O redirect apontava para `bitrix24-sync`, que tem
// `verify_jwt = true` — o gateway respondia 401 antes de o codigo rodar, entao
// `oauth_callback` nunca executava, `bitrix24_tokens` nunca era populada e a
// integracao inteira ficava em "Bitrix24 not connected".
//
// POR QUE UMA EDGE SEPARADA: publicar so esta (verify_jwt = false) nao abre as
// outras acoes de `bitrix24-sync` (disconnect, get_deals, refresh_token...).
// A porta de entrada e protegida pelo `state` assinado emitido por
// `get_auth_url` — que continua atras do verify_jwt de `bitrix24-sync`.
//
// O dominio NUNCA vem da requisicao (`resolverDominioBitrix24` le o secret
// BITRIX24_DOMAIN); foi o vetor do C-007.

import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.89.0";
import { resolverDominioBitrix24, urlPortalBitrix24 } from "../_shared/bitrix24-domain.ts";
import { verificarState } from "../_shared/bitrix24-oauth-state.ts";
import { corsFor } from "../_shared/cors.ts";
import { TIMEOUT_MEDIO_MS } from "../_shared/httpTimeout.ts";
import { logger } from "../_shared/logger.ts";

/** Segredo do `state`. Cai em SUPABASE_SERVICE_ROLE_KEY para nao exigir secret novo. */
function segredoState(): string {
  return Deno.env.get("BITRIX24_OAUTH_STATE_SECRET") ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
}

function pagina(titulo: string, mensagem: string, ok: boolean): Response {
  // A janela e aberta por `window.open` na tela de conexao: fecha sozinha e
  // avisa o opener. Sem HTML vindo da requisicao (sem XSS refletido).
  const evento = ok ? "bitrix24_connected" : "bitrix24_error";
  const escapo = mensagem.replace(/[&<>"]/gu, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
  return new Response(
    `<!doctype html><html><head><meta charset="utf-8"><title>${titulo}</title></head><body>
<p>${escapo}</p>
<script>
  try { window.opener?.postMessage(${JSON.stringify(evento)}, "*"); } catch (e) { /* Item 256: opener fechado ou cross-origin — o aviso e best-effort. */ }
  if (window.opener) window.close();
</script>
</body></html>`,
    { status: ok ? 200 : 400, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } },
  );
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsFor(req) });

  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const erroDoPortal = url.searchParams.get("error");

  if (erroDoPortal) {
    logger.warn("bitrix24-oauth-callback: portal recusou a autorizacao", { erro: erroDoPortal });
    return pagina("Autorizacao recusada", `O Bitrix24 recusou a autorizacao (${erroDoPortal}).`, false);
  }

  const confere = await verificarState(segredoState(), state);
  if (!confere.ok) {
    // Sem state valido nao ha troca de codigo: URL forjada nao popula tokens.
    logger.warn("bitrix24-oauth-callback: state recusado", { motivo: confere.motivo });
    return pagina("Retorno invalido", `Retorno do OAuth recusado: ${confere.motivo}.`, false);
  }

  if (!code) return pagina("Retorno invalido", "Authorization code missing.", false);

  const dominio = resolverDominioBitrix24(Deno.env, null);
  if (!dominio.ok) return pagina("Configuracao ausente", dominio.motivo, false);

  const clientId = Deno.env.get("BITRIX24_CLIENT_ID");
  const clientSecret = Deno.env.get("BITRIX24_CLIENT_SECRET");
  if (!clientId || !clientSecret) {
    return pagina("Configuracao ausente", "BITRIX24_CLIENT_ID/BITRIX24_CLIENT_SECRET nao configurados.", false);
  }

  try {
    const resposta = await fetch(`${urlPortalBitrix24(dominio.domain)}/oauth/token/`, {
      signal: AbortSignal.timeout(TIMEOUT_MEDIO_MS),
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        client_id: clientId,
        client_secret: clientSecret,
        code,
      }),
    });

    const tokens = await resposta.json().catch(() => ({}));
    if (!resposta.ok || tokens.error || !tokens.access_token) {
      logger.error("bitrix24-oauth-callback: troca de codigo falhou", {
        status: resposta.status,
        erro: tokens.error ?? "sem access_token",
      });
      return pagina("Falha ao conectar", `O Bitrix24 nao devolveu um token (${tokens.error ?? resposta.status}).`, false);
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );
    const expiresAt = new Date(Date.now() + Number(tokens.expires_in ?? 3600) * 1000).toISOString();
    const { error } = await supabase.from("bitrix24_tokens").upsert({
      domain: dominio.domain,
      access_token: tokens.access_token,
      refresh_token: tokens.refresh_token,
      expires_at: expiresAt,
    }, { onConflict: "domain" });

    if (error) {
      logger.error("bitrix24-oauth-callback: falha ao gravar token", { erro: error.message });
      return pagina("Falha ao salvar", "Token obtido, mas nao foi possivel gravar a conexao.", false);
    }

    return pagina("Bitrix24 conectado", "Bitrix24 conectado com sucesso. Pode fechar esta janela.", true);
  } catch (erro) {
    logger.error("bitrix24-oauth-callback: erro inesperado", { erro: String(erro) });
    return pagina("Falha ao conectar", "Erro inesperado ao falar com o Bitrix24.", false);
  }
});