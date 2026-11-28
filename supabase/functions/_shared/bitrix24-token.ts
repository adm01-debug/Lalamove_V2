// Renovacao do token OAuth do Bitrix24. Extraido do `bitrix24-sync` para poder ser
// chamado direto (sem HTTP contra a propria edge, que exige JWT e devolvia 401).
//
// Duas licoes que este modulo carrega, ambas observadas no defeito original:
//  1. o token renovado PRECISA voltar para quem chamou -- renovar e continuar usando o
//     access_token expirado fazia a sincronizacao falhar mesmo depois do refresh;
//  2. recusa do provedor precisa virar erro legivel, nao 500. Sem checar `tokenResponse.ok`
//     e `tokens.error`, `expires_in` ficava undefined e `new Date(NaN).toISOString()`
//     lancava RangeError, que o catch generico convertia em "Internal server error".

export interface BitrixTokensRefreshable {
  id: string;
  access_token: string;
  refresh_token: string;
  expires_at: string;
  domain: string | null;
}

export type RefreshResult =
  | { ok: true; accessToken: string }
  | { ok: false; status: number; error: string; detalhe?: string };

export interface RefreshDeps {
  env: Pick<typeof Deno.env, "get">;
  fetch: typeof fetch;
  /** Dominio ja validado por `resolverDominioBitrix24` (host puro, sem protocolo). */
  domain: string;
  /** Grava os tokens novos. Recebe os valores ja calculados. */
  persistir: (novos: {
    access_token: string;
    refresh_token: string;
    expires_at: string;
  }) => Promise<{ error: { message: string } | null }>;
  agora?: () => number;
}

/** O access_token venceu? Comparacao direta entre instantes (sem `Date` intermediario). */
export function tokenExpirado(expiresAt: string | null | undefined, agoraMs: number): boolean {
  if (!expiresAt) return true;
  const instante = Date.parse(expiresAt);
  // Data ilegivel conta como expirada: insistir com ela so gera 401 do provedor.
  if (Number.isNaN(instante)) return true;
  return instante <= agoraMs;
}

/**
 * Pede um token novo ao portal do Bitrix24 e grava. Devolve o access_token novo em
 * `accessToken` para o chamador usar imediatamente.
 */
export async function renovarTokenBitrix24(
  deps: RefreshDeps,
  tokenData: BitrixTokensRefreshable,
): Promise<RefreshResult> {
  const clientId = deps.env.get("BITRIX24_CLIENT_ID");
  const clientSecret = deps.env.get("BITRIX24_CLIENT_SECRET");
  if (!clientId || !clientSecret) {
    return { ok: false, status: 400, error: "Missing Bitrix24 credentials" };
  }

  let resposta: Response;
  try {
    resposta = await deps.fetch(`https://${deps.domain}/oauth/token/`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "refresh_token",
        client_id: clientId,
        client_secret: clientSecret,
        refresh_token: tokenData.refresh_token,
      }),
    });
  } catch (erro) {
    const detalhe = erro instanceof Error ? erro.message : "falha de rede";
    return { ok: false, status: 502, error: "Bitrix24 indisponivel", detalhe };
  }

  let tokens: Record<string, unknown>;
  try {
    tokens = (await resposta.json()) as Record<string, unknown>;
  } catch {
    return {
      ok: false,
      status: 502,
      error: `Bitrix24 respondeu ${resposta.status} sem JSON`,
    };
  }

  const erroProvedor = typeof tokens.error === "string" ? tokens.error : null;
  if (!resposta.ok || erroProvedor) {
    const descricao =
      typeof tokens.error_description === "string" ? tokens.error_description : undefined;
    // Repassar o codigo do provedor e o que permite o operador descobrir que o
    // problema e credencial/expiracao de refresh e nao "sistema fora do ar".
    return {
      ok: false,
      status: resposta.ok ? 400 : resposta.status === 401 || resposta.status === 403 ? 400 : 502,
      error: erroProvedor ?? `Bitrix24 respondeu ${resposta.status}`,
      detalhe: descricao,
    };
  }

  const accessToken = typeof tokens.access_token === "string" ? tokens.access_token : "";
  const refreshToken =
    typeof tokens.refresh_token === "string" ? tokens.refresh_token : tokenData.refresh_token;
  const expiresIn = Number(tokens.expires_in);
  if (!accessToken || !Number.isFinite(expiresIn) || expiresIn <= 0) {
    return {
      ok: false,
      status: 502,
      error: "Bitrix24 devolveu token incompleto",
    };
  }

  const agora = (deps.agora ?? Date.now)();
  // Margem de 60s: token que vence no meio do request seguinte volta a gerar 401.
  const expiresAt = new Date(agora + (expiresIn - 60) * 1000).toISOString();

  const gravacao = await deps.persistir({
    access_token: accessToken,
    refresh_token: refreshToken,
    expires_at: expiresAt,
  });
  if (gravacao.error) {
    // Sem gravar, o refresh_token usado acima pode ja ter sido invalidado pelo Bitrix
    // (ele rotaciona): seguir com o token novo so na memoria perderia a conexao.
    return {
      ok: false,
      status: 500,
      error: "Falha ao gravar o token renovado",
      detalhe: gravacao.error.message,
    };
  }

  return { ok: true, accessToken };
}