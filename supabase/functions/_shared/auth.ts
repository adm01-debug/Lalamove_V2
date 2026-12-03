import { createClient } from "jsr:@supabase/supabase-js@2";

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

/** Returns a 403 response when the caller lacks the required role. */
function forbidden(requiredRoles: string[], extra: Record<string, string> = {}): Response {
  return new Response(
    JSON.stringify({ error: `Forbidden: one of [${requiredRoles.join(", ")}] role required` }),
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
): Promise<{ error: Response | null }> {
  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return { error: unauthorized("Unauthorized", extraHeaders) };
  }

  // Chamadas internas entre edges (job-worker, cron, webhook) chegam com o
  // Bearer da service_role e não têm linha em user_roles; sem esta saída todo
  // job agendado viraria 403 depois que uma edge ganha gate de papel.
  const bearer = authHeader.replace(/^Bearer\s+/i, "").trim();
  if (SUPABASE_SERVICE_ROLE_KEY && bearer === SUPABASE_SERVICE_ROLE_KEY) {
    return { error: null };
  }

  const result = await fetchRoleResolution(
    authHeader,
    roles,
    SUPABASE_URL,
    SUPABASE_ANON_KEY,
    SUPABASE_SERVICE_ROLE_KEY,
  );
  if (result.status === 200) return { error: null };
  if (result.status === 403) return { error: forbidden(roles, extraHeaders) };
  return { error: unauthorized("Unauthorized", extraHeaders) };
}

/** Payload do JWT (sem validar assinatura) ? usado s? como fallback e para
 * descartar token expirado antes de chamar a Auth API. */
function decodeJwtPayload(token: string): { sub?: unknown; exp?: unknown } | null {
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
): Promise<{ status: 200 | 401 | 403; userId: string | null }> {
  const anonClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  let userId: string | null = null;
  const userResult = await anonClient.auth.getUser();
  const user = userResult.data?.user;
  if (!userResult.error && user?.id) {
    userId = user.id;
    const appMetadata = (user.app_metadata ?? {}) as Record<string, unknown>;
    const claimRole = appMetadata.role as string | undefined;
    if (claimRole && roles.includes(claimRole)) {
      return { status: 200, userId };
    }
  } else {
    // `getUser()` fala com a Auth API; quando ela não devolve o usuário, o
    // `getClaims` confere a assinatura do JWT localmente (HS256 do projeto).
    // Sem essa segunda via, qualquer usuário cujo token só o gateway validou
    // levava 401 em vez de ser resolvido por `user_roles`.
    const token = authHeader.replace(/^Bearer\s+/i, "").trim();
    const decoded = decodeJwtPayload(token);
    const expired = typeof decoded?.exp === "number" && decoded.exp * 1000 <= Date.now();
    if (!decoded || expired) {
      return { status: 401, userId: null };
    }
    const claimsResult = await anonClient.auth.getClaims(token);
    const claims = claimsResult.data?.claims as { sub?: unknown } | undefined;
    const sub = claims?.sub ?? decoded.sub;
    if (claimsResult.error && typeof decoded.sub !== "string") {
      return { status: 401, userId: null };
    }
    if (typeof sub !== "string") {
      return { status: 401, userId: null };
    }
    userId = sub;
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: rows } = await adminClient
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .eq("is_active", true);

  const dbRoles = new Set((rows ?? []).map((row) => (row as { role: string }).role));
  return roles.some((role) => dbRoles.has(role))
    ? { status: 200, userId }
    : { status: 403, userId };
}
