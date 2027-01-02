// Versao fixa de proposito: `jsr:@supabase/supabase-js@2` resolvia para a
// ultima publicacao e, em 2026-12-15, a 2.120.1 do JSR trazia
// `npm:@supabase/auth-js@2.120.1` que o bundler do CLI nao montava — o deploy
// de TODAS as edges que importam este arquivo (14) falhava com
// "failed to create the graph". Pin concreto e via esm.sh, igual aos irmaos.
import { createClient, type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.89.0";
import { isServiceKeyToken } from "./serviceKey.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

/** Returns a 401 response when the Authorization header is missing/invalid. */
function unauthorized(msg = "Unauthorized", extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify({ error: msg }), {
    status: 401,
    headers: { ...extra, "Content-Type": "application/json" },
  });
}

/**
 * Returns a 403 response when the caller lacks the required role. `code`
 * distingue o segundo fator ausente (`MFA_REQUIRED`) para o front oferecer a
 * inscri??o/verifica??o em vez de "acesso negado".
 */
function forbidden(
  requiredRoles: string[],
  extra: Record<string, string> = {},
  code?: "MFA_REQUIRED",
): Response {
  return new Response(
    JSON.stringify({
      error: code === "MFA_REQUIRED"
        ? "Forbidden: MFA (aal2) required for this action"
        : `Forbidden: one of [${requiredRoles.join(", ")}] role required`,
      ...(code ? { code } : {}),
    }),
    { status: 403, headers: { ...extra, "Content-Type": "application/json" } },
  );
}

/**
 * Verifica se o caller tem ao menos um dos roles informados.
 *
 * O role é resolvido em duas etapas, para não bloquear quem tem permissão:
 *  1. claim do JWT `app_metadata.role` — só o `service_role` escreve ali; o
 *     `user_metadata.role` é editável pelo próprio usuário
 *     (`auth.updateUser({ data: { role: "admin" } })`) e por isso NÃO é aceito,
 *     sob pena de autopromoção;
 *  2. fonte canônica `public.user_roles`, lida com `service_role` porque
 *     `public.has_role` teve o EXECUTE revogado de `authenticated` na migration
 *     20260715164406.
 *
 * Retorna `{ error: Response }` se não autorizado, `{ error: null }` se OK:
 *
 * ```ts
 * const { error } = await requireRole(req, ["admin", "manager"]);
 * if (error) return error;
 * ```
 */
export async function requireRole(
  req: Request,
  roles: string[],
  extraHeaders: Record<string, string> = {},
  options: { requireMfa?: boolean } = {},
): Promise<{ error: Response | null }> {
  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return { error: unauthorized("Unauthorized", extraHeaders) };
  }

  // Chamadas internas entre edges (job-worker, cron, webhook) chegam com o
  // Bearer da service_role e não têm linha em user_roles; sem esta saída todo
  // job agendado viraria 403 depois que uma edge ganha gate de papel.
  const bearer = authHeader.replace(/^Bearer\s+/i, "").trim();
  if ((SUPABASE_SERVICE_ROLE_KEY && bearer === SUPABASE_SERVICE_ROLE_KEY) || isServiceKeyToken(bearer)) {
    return { error: null };
  }

  const result = await fetchRoleResolution(
    authHeader,
    roles,
    SUPABASE_URL,
    SUPABASE_ANON_KEY,
    SUPABASE_SERVICE_ROLE_KEY,
  );
  if (result.status === 200) {
    // A??es de alto impacto (gest?o de papel, rota??o de token) seguem a mesma
    // regra da RLS: admin com MFA validada na sess?o (AAL2).
    if (options.requireMfa && result.aal !== "aal2") {
      return { error: forbidden(roles, extraHeaders, "MFA_REQUIRED") };
    }
    return { error: null };
  }
  if (result.status === 403) return { error: forbidden(roles, extraHeaders) };
  return { error: unauthorized("Unauthorized", extraHeaders) };
}

/**
 * `true` quando o `Authorization` pertence a service_role: ou e o secret
 * literal, ou e um JWT cujo claim `role` e `service_role` e que a Auth API
 * aceita.
 *
 * A segunda forma existe por causa dos crons do Postgres: `net.http_post` monta
 * o header a partir de `vault.decrypted_secrets` (migration 20261206180000),
 * entao o token chega como JWT de cron e nunca bate com `SUPABASE_SERVICE_ROLE_KEY`
 * por igualdade.
 *
 * O claim sozinho NAO basta: um `anon` autenticado tambem tem JWT, e o payload
 * e legivel sem assinatura. Por isso o token ainda passa por `getUser`, que
 * valida a assinatura no servidor.
 */
export async function isServiceRoleCaller(req: Request): Promise<boolean> {
  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) return false;
  const token = authHeader.replace(/^Bearer\s+/i, "").trim();
  if (!token) return false;
  if (SUPABASE_SERVICE_ROLE_KEY && token === SUPABASE_SERVICE_ROLE_KEY) return true;
  if (isServiceKeyToken(token)) return true;

  const payload = decodeJwtPayload(token);
  if (payload?.role !== "service_role") return false;
  if (typeof payload.exp === "number" && payload.exp * 1000 <= Date.now()) return false;

  const client = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await client.auth.getUser(token);
  return !error && Boolean(data?.user);
}

/**
 * Atalho de `requireRole` para administrador, com MFA obrigatoria.
 *
 * Criado na etapa 105 porque `rotate-tokens` importava `requireAdmin` desde a
 * #427 e este export nunca existiu: o `deno check` acusava TS2305 e o deploy
 * (`supabase functions deploy --yes`, sem typecheck no workflow) publicava a
 * edge mesmo assim. O import nao resolvido derruba a funcao em tempo de carga,
 * entao a rota responde 500 sem chegar a rotacionar token nenhum.
 */
export function requireAdmin(
  req: Request,
  extraHeaders: Record<string, string> = {},
  options: { requireMfa?: boolean } = {},
): Promise<{ error: Response | null }> {
  // Item 766: o comentario acima prometia MFA e o padrao entregue era nao
  // exigir — `rotate-tokens` chamava sem opcao e rotacionava com AAL1. Acoes de
  // admin pedem o segundo fator por padrao; quem realmente nao puder exigi
  // passa `{ requireMfa: false }` de forma explicita.
  return requireRole(req, ["admin"], extraHeaders, { requireMfa: options.requireMfa ?? true });
}

/**
 * N?vel de garantia da sess?o (`aal2` = segundo fator validado). O `getClaims`
 * valida a assinatura, ent?o o valor n?o pode ser forjado pelo cliente.
 */
async function resolveAal(
  client: SupabaseClient,
  authHeader: string,
): Promise<string | null> {
  const claimsResult = await client.auth.getClaims(authHeader.replace(/^Bearer\s+/i, "").trim());
  const claims = claimsResult.data?.claims as { aal?: unknown } | undefined;
  return typeof claims?.aal === "string" ? claims.aal : null;
}

/** Payload do JWT (sem validar assinatura) ? usado s? como fallback e para
 * descartar token expirado antes de chamar a Auth API. */
function decodeJwtPayload(token: string): { sub?: unknown; exp?: unknown; role?: unknown } | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  try {
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
    const parsed = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(padded), (c) => c.charCodeAt(0))));
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * Resolve o papel do dono do `Authorization` sem depender de nada que o próprio
 * usuário escreva: `userId` vem da Auth API (`getUser`) ou da assinatura do JWT
 * (`getClaims`), e o papel, de `app_metadata.role` (só service_role grava) ou de
 * `public.user_roles`.
 *
 * Devolve `200` liberado, `403` sem papel e `401` quando o token não resolve
 * usuário nenhum. Exportada para teste; as edges usam `requireRole`.
 */
export async function fetchRoleResolution(
  authHeader: string,
  roles: string[],
  supabaseUrl: string,
  anonKey: string,
  serviceRoleKey: string,
): Promise<{ status: 200 | 401 | 403; userId: string | null; aal: string | null }> {
  const anonClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  let userId: string | null = null;
  let aal: string | null = null;
  // Item 861: o papel do claim so decide quando o banco nao tem nenhuma linha
  // para o usuario. Antes ele vencia o banco e um papel temporario vencido
  // seguia valido na edge ate o JWT expirar.
  let claimRole: string | null = null;
  const userResult = await anonClient.auth.getUser();
  const user = userResult.data?.user;
  if (!userResult.error && user?.id) {
    userId = user.id;
    // E166: `getUser()` nem sempre devolve `aal`; o nivel de garantia que importa
    // e o do JWT conferido por `getClaims` (aal2 = segundo fator validado).
    const aalClaim = (user as { aal?: unknown }).aal;
    if (typeof aalClaim === "string") aal = aalClaim;
    const appMetadata = (user.app_metadata ?? {}) as Record<string, unknown>;
    if (typeof appMetadata.role === "string") claimRole = appMetadata.role;
  } else {
    // `getUser()` fala com a Auth API; quando ela não devolve o usuário, o
    // `getClaims` confere a assinatura do JWT localmente (HS256 do projeto).
    // Sem essa segunda via, qualquer usuário cujo token só o gateway validou
    // levava 401 em vez de ser resolvido por `user_roles`.
    const token = authHeader.replace(/^Bearer\s+/i, "").trim();
    const decoded = decodeJwtPayload(token);
    const expired = typeof decoded?.exp === "number" && decoded.exp * 1000 <= Date.now();
    if (!decoded || expired) {
      return { status: 401, userId: null, aal: null };
    }
    const claimsResult = await anonClient.auth.getClaims(token);
    const claims = claimsResult.data?.claims as { sub?: unknown; aal?: unknown } | undefined;
    if (typeof claims?.aal === "string") aal = claims.aal;
    // SEGURANCA: o `sub` so pode vir de `getClaims`, que confere a ASSINATURA do
    // JWT. `decodeJwtPayload` e so `atob`: quando o fallback aceitava o `sub`
    // dele, bastava forjar `cabecalho.payload.assinatura-qualquer` com o uuid de
    // um usuario que tenha papel para passar neste gate — o papel e lido logo
    // abaixo com service_role, sem outra barreira. Em `evaluate-driver`
    // (config.toml: verify_jwt = false) nem o gateway validava o token antes.
    if (claimsResult.error || typeof claims?.sub !== "string") {
      return { status: 401, userId: null, aal: null };
    }
    userId = claims.sub;
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: rows } = await adminClient
    .from("user_roles")
    .select("role, expires_at")
    .eq("user_id", userId)
    .eq("is_active", true);

  // Item 861: `user_roles.expires_at` existe desde 20261203190000 e `has_role()`
  // no banco ja respeita (`expires_at IS NULL OR expires_at > now()`), mas este
  // gate so olhava `is_active`. Um papel temporario vencido seguia dando acesso
  // a edge depois de perder o acesso ao banco — as duas barreiras divergiam.
  const agora = Date.now();
  const linhas = (rows ?? []) as { role: string; expires_at: string | null }[];
  const dbRoles = new Set(
    linhas
      .filter((row) => !row.expires_at || Date.parse(row.expires_at) > agora)
      .map((row) => row.role),
  );
  // Com linha no banco, o banco manda (inclusive quando ela venceu). Sem linha
  // nenhuma, cai no claim do JWT — provisionamento antigo e service tokens.
  const autorizado = linhas.length > 0
    ? roles.some((role) => dbRoles.has(role))
    : claimRole !== null && roles.includes(claimRole);
  return autorizado
    ? { status: 200, userId, aal: aal ?? (await resolveAal(anonClient, authHeader)) }
    : { status: 403, userId, aal: null };
}
