// `state` assinado do retorno OAuth do Bitrix24 (etapa 280, achado M-142).
//
// MOTIVO: o redirect do Bitrix24 chega como GET de NAVEGADOR, sem header
// `Authorization`. Com `bitrix24-sync` em `verify_jwt = true` o gateway do
// Supabase respondia 401 antes de o codigo rodar, entao `oauth_callback` nunca
// executava, `bitrix24_tokens` nunca era populada e a integracao inteira ficava
// em "Bitrix24 not connected".
//
// A edge nova (`bitrix24-oauth-callback`) precisa ser publica por natureza. Para
// ela nao virar um endpoint que qualquer um fecha, o `state` viaja assinado com
// HMAC-SHA256 e valida no retorno: so um `get_auth_url` legítimo (que passou pelo
// verify_jwt de `bitrix24-sync`) consegue produzir um state aceito. O `nonce`
// tambem vence, para um link antigo nao servir para sempre.
//
// O `state` NAO transporta dominio: o dominio continua vindo de
// `resolverDominioBitrix24` (secret BITRIX24_DOMAIN). Injetar `domain` por ali
// seria o mesmo vetor do C-007.

export const STATE_TTL_MS = 15 * 60 * 1000;

export type VerificacaoState =
  | { ok: true; nonce: string }
  | { ok: false; motivo: string };

function base64Url(bytes: Uint8Array): string {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/u, "");
}

async function hmac(secret: string, payload: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
  return base64Url(new Uint8Array(sig));
}

/** Comparacao em tempo constante sobre strings de mesmo tamanho. */
function iguaisSeguro(a: string, b: string): boolean {
  const ba = new TextEncoder().encode(a);
  const bb = new TextEncoder().encode(b);
  if (ba.length !== bb.length) return false;
  let diff = 0;
  for (let i = 0; i < ba.length; i++) diff |= ba[i] ^ bb[i];
  return diff === 0;
}

/** Valor opaco: `<expiraEpoch>.<nonce>.<assinatura>`. */
export async function assinarState(
  secret: string,
  agoraMs: number = Date.now(),
  nonce: string = crypto.randomUUID(),
): Promise<string> {
  // Sem segredo nao ha state confiavel: falha aqui, nao no retorno.
  if (!secret) throw new Error("segredo ausente para assinar o state");
  const expira = Math.floor((agoraMs + STATE_TTL_MS) / 1000);
  const payload = `${expira}.${nonce}`;
  return `${payload}.${await hmac(secret, payload)}`;
}

/** Confere assinatura e validade. Nao lanca: devolve o motivo da recusa. */
export async function verificarState(
  secret: string,
  state: string | null | undefined,
  agoraMs: number = Date.now(),
): Promise<VerificacaoState> {
  if (!secret) return { ok: false, motivo: "segredo ausente para verificar o state" };
  if (!state) return { ok: false, motivo: "state ausente no retorno do OAuth" };
  const partes = state.split(".");
  if (partes.length !== 3) return { ok: false, motivo: "state malformado" };
  const [expiraTexto, nonce, assinatura] = partes;
  const esperada = await hmac(secret, `${expiraTexto}.${nonce}`);
  if (!iguaisSeguro(assinatura, esperada)) return { ok: false, motivo: "assinatura do state invalida" };
  const expira = Number(expiraTexto);
  if (!Number.isFinite(expira)) return { ok: false, motivo: "state malformado" };
  if (expira * 1000 < agoraMs) return { ok: false, motivo: "state expirado" };
  return { ok: true, nonce };
}