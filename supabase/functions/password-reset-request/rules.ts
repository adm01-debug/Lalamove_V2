// Regras do produtor da fila de reset de senha, separadas do handler para
// poderem ser testadas sem rede (mesmo padrao de telemetry-csp-report/report.ts).

export const MAX_IP_PER_WINDOW = 5;
export const MAX_EMAIL_PER_WINDOW = 2;
export const WINDOW_MS = 15 * 60_000;
export const MAX_EMAIL_LENGTH = 254;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

type Bucket = { count: number; resetAt: number };

export interface Limiter {
  (key: string): boolean;
}

export function createLimiter(max: number, windowMs: number, now: () => number = Date.now): Limiter {
  const buckets = new Map<string, Bucket>();
  return (key: string): boolean => {
    const t = now();
    const current = buckets.get(key);
    if (!current || current.resetAt <= t) {
      buckets.set(key, { count: 1, resetAt: t + windowMs });
      if (buckets.size > 10_000) {
        for (const [k, b] of buckets) if (b.resetAt <= t) buckets.delete(k);
      }
      return true;
    }
    current.count += 1;
    return current.count <= max;
  };
}

/** Normaliza para comparar/gravar: caixa baixa e sem espacos nas pontas. */
export function normalizeEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  if (email.length === 0 || email.length > MAX_EMAIL_LENGTH) return null;
  return EMAIL_RE.test(email) ? email : null;
}

/** Primeiro IP do X-Forwarded-For, ou o header da CDN; null quando nao ha. */
export function clientIp(headers: Headers): string | null {
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (forwarded) return forwarded;
  const cdn = headers.get("cf-connecting-ip")?.trim();
  return cdn || null;
}
