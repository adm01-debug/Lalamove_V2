// Rate limit por chamador do geo-gateway - extraido do index.ts para ser testavel
// (importar o index dispara Deno.serve e cria o client Supabase no topo).
import type { GeoFunction } from "./providers/types.ts";
import { isServiceKeyToken } from "../_shared/serviceKey.ts";

// Rate limit por usuário (uid do JWT): autocomplete 60/min, demais 20/min — em memória por instância.
const USER_LIMITS: Partial<Record<GeoFunction, number>> = { autocomplete: 60, tiles: 120 };
const userBuckets = new Map<string, { minute: number; count: number }>();
/**
 * `uid === null` = chamada interna (`service_role`), sem balde por usuário. O job-worker
 * não tem `sub` no JWT, então caía no fallback `"service_role"` e TODO o trabalho de fila
 * (geocode-batch, route, snap) dividia um único balde de 20/min: em pico o sistema barrava
 * a si mesmo. Para as chamadas internas o custo já é controlado por
 * `resolver.rateGuard`/`waitForCapacity` e pelo `geo_budget`, que é o limite que importa.
 */
export function userAllowed(uid: string | null, fn: GeoFunction): boolean {
  if (uid === null) return true;
  const limit = USER_LIMITS[fn] ?? 20;
  const minute = Math.floor(Date.now() / 60_000);
  const key = `${uid}:${fn}`;
  const b = userBuckets.get(key);
  if (!b || b.minute !== minute) { userBuckets.set(key, { minute, count: 1 }); return true; }
  if (b.count >= limit) return false;
  b.count++; return true;
}

/** `null` quando o chamador é `service_role` (interno, sem usuário a limitar). */
export function uidFromJwt(req: Request): string | null {
  // verify_jwt=true já validou a assinatura; aqui só lemos o payload para saber quem chamou
  try {
    const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
    if (isServiceKeyToken(token)) return null;
    const payload = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    if (payload.role === "service_role") return null;
    return String(payload.sub ?? "anon");
  } catch { return "anon"; }
}

