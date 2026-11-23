import { createClient } from "jsr:@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;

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
 * Verifies that the caller has at least one of the given roles via
 * `app_metadata.role` from the JWT claims.
 *
 * Returns `{ error: Response }` if unauthorized/forbidden, `{ error: null }`
 * on success.  Callers should return the error response immediately:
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

  const anonClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: authHeader } },
  });

  const { data: { user }, error: userError } = await anonClient.auth.getUser();
  if (userError || !user) {
    return { error: unauthorized("Unauthorized", extraHeaders) };
  }

  const role = (user.app_metadata as Record<string, unknown>)?.role as string | undefined;
  if (!role || !roles.includes(role)) {
    return { error: forbidden(roles, extraHeaders) };
  }

  return { error: null };
}

/** Convenience wrapper — requires role "admin". */
export function requireAdmin(
  req: Request,
  extraHeaders: Record<string, string> = {},
): Promise<{ error: Response | null }> {
  return requireRole(req, ["admin"], extraHeaders);
}