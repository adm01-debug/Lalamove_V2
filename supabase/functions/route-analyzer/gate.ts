import { isServiceKeyToken } from "../_shared/serviceKey.ts";

// verify_jwt=true ja validou a assinatura; aqui so lemos o payload para saber
// quem chamou (mesmo padrao de geo-admin/simulate-driver-movement).
export function getCaller(
  req: Request,
): { uid: string | null; isServiceRole: boolean } {
  try {
    const token = (req.headers.get("authorization") ?? "").replace(
      /^Bearer\s+/i,
      "",
    );
    if (isServiceKeyToken(token)) return { uid: null, isServiceRole: true };
    const payload = JSON.parse(
      atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")),
    );
    if (payload.role === "service_role") {
      return { uid: null, isServiceRole: true };
    }
    return { uid: payload.sub ?? null, isServiceRole: false };
  } catch {
    return { uid: null, isServiceRole: false };
  }
}

// Custo de IA por usuario: o gateway Lovable so avisa (402) depois que o credito
// acabou, entao o teto tem que ser nosso.
export const AI_REQUESTS_PER_MINUTE = 10;
const userBuckets = new Map<string, { minute: number; count: number }>();
export function userAllowed(uid: string, nowMs: number = Date.now()): boolean {
  const minute = Math.floor(nowMs / 60_000);
  const b = userBuckets.get(uid);
  if (!b || b.minute !== minute) {
    userBuckets.set(uid, { minute, count: 1 });
    return true;
  }
  if (b.count >= AI_REQUESTS_PER_MINUTE) return false;
  b.count++;
  return true;
}

export function resetBuckets(): void {
  userBuckets.clear();
}

type SupabaseLike = {
  from: (table: string) => {
    select: (cols: string) => {
      eq: (col: string, val: string) => {
        in: (
          col: string,
          vals: string[],
        ) => PromiseLike<
          {
            data:
              | Array<
                {
                  role: string;
                  is_active: boolean | null;
                  expires_at: string | null;
                }
              >
              | null;
            error: unknown;
          }
        >;
      };
    };
  };
};

export type GateResult =
  | { ok: true }
  | { ok: false; status: 401 | 429 | 403 | 500; error: string };

/**
 * Analise de rota/desempenho e informacao de gestao: so admin/manager ativo e nao
 * expirado. Sem isso o acesso mais basico do sistema gasta tokens pagos e le pedidos
 * completos (service_role ignora RLS) com nome do cliente.
 */
export async function requireManagerOrServiceRole(
  req: Request,
  supabase: SupabaseLike,
  nowMs: number = Date.now(),
): Promise<GateResult> {
  const { uid, isServiceRole } = getCaller(req);
  if (isServiceRole) return { ok: true };
  if (!uid) return { ok: false, status: 401, error: "Unauthorized" };
  if (!userAllowed(uid, nowMs)) {
    return {
      ok: false,
      status: 429,
      error: "Rate limit exceeded. Please try again in a moment.",
    };
  }
  const { data: roles, error: rolesError } = await supabase
    .from("user_roles")
    .select("role, is_active, expires_at")
    .eq("user_id", uid)
    .in("role", ["admin", "manager"]);
  if (rolesError) {
    return { ok: false, status: 500, error: "Internal server error" };
  }
  const allowed = (roles ?? []).some(
    (r) =>
      r.is_active === true &&
      (!r.expires_at || new Date(r.expires_at).getTime() > nowMs),
  );
  if (!allowed) {
    return {
      ok: false,
      status: 403,
      error: "Forbidden: requires admin or manager role",
    };
  }
  return { ok: true };
}
