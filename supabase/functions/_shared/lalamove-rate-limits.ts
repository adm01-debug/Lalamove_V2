/**
 * Etapa 205 — leitura única dos headers de quota da Lalamove.
 *
 * A Lalamove publica os limites POR ENDPOINT, no formato
 * `ratelimits-limit-{endpoint}` / `ratelimits-remaining-{endpoint}` /
 * `ratelimits-reset-{endpoint}` (reset em Unix seconds). O nome do endpoint no
 * sufixo não deriva do path (`/v3/cities` chega como `getcities`), então a
 * leitura é por prefixo e nunca por igualdade.
 *
 * Antes disto havia duas leituras diferentes: `lalamove-gateway` acertava o
 * prefixo e gravava valores reais; `lalamove-api` procurava a chave exata,
 * nunca encontrava e gravava `null` em `lalamove_rate_limits` — o que também
 * tornava morto o aviso de quota crítica.
 *
 * `usageRatio` sai sempre em fração de 0 a 1, que é a escala usada pelo
 * trigger `lalamove_rate_limits_alert` (>= 0.95 = crítico). O painel
 * (`LalamoveQuotaPage`) formata como percentual.
 */

export interface LalamoveRateLimits {
  limitTotal: number | null;
  limitRemaining: number | null;
  limitResetAt: string | null;
  usageRatio: number | null;
  raw: Record<string, string>;
}

interface HeaderSource {
  forEach(callback: (value: string, key: string) => void): void;
}

function normalizarReset(segundos: number): string | null {
  // Unix timestamp em segundos; toleramos milissegundos.
  const ms = segundos > 1e11 ? segundos : segundos * 1000;
  const date = new Date(ms);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/**
 * Devolve `null` quando a resposta não trouxe nenhum header `ratelimits-*`.
 * Prefere o primeiro sufixo encontrado; a leitura sem sufixo fica como
 * fallback, porque o doc não garante que todo endpoint mande o sufixo.
 */
export function readLalamoveRateLimits(headers: HeaderSource): LalamoveRateLimits | null {
  const raw: Record<string, string> = {};
  let limitTotal: number | null = null;
  let limitRemaining: number | null = null;
  let limitResetAt: string | null = null;
  let totalSemSufixo: number | null = null;
  let remainingSemSufixo: number | null = null;

  headers.forEach((value, key) => {
    const lower = key.toLowerCase();
    if (!lower.startsWith('ratelimits-')) return;
    raw[lower] = value;

    const numeric = Number.parseInt(value, 10);
    if (!Number.isFinite(numeric)) return;

    if (lower === 'ratelimits-limit') totalSemSufixo = numeric;
    else if (lower === 'ratelimits-remaining') remainingSemSufixo = numeric;
    else if (lower.startsWith('ratelimits-limit-') && limitTotal === null) limitTotal = numeric;
    else if (lower.startsWith('ratelimits-remaining-') && limitRemaining === null) limitRemaining = numeric;
    else if (lower.startsWith('ratelimits-reset-') && limitResetAt === null) limitResetAt = normalizarReset(numeric);
  });

  if (Object.keys(raw).length === 0) return null;

  if (limitTotal === null) limitTotal = totalSemSufixo;
  if (limitRemaining === null) limitRemaining = remainingSemSufixo;

  const usageRatio =
    limitTotal !== null && limitTotal > 0 && limitRemaining !== null
      ? Math.min(1, Math.max(0, (limitTotal - limitRemaining) / limitTotal))
      : null;

  return { limitTotal, limitRemaining, limitResetAt, usageRatio, raw };
}

/** Guarda mínima de `Headers`/`Record` para quem já tem o objeto de headers. */
export function readLalamoveRateLimitsFromRecord(headers: Record<string, string>): LalamoveRateLimits | null {
  return readLalamoveRateLimits({
    forEach: (callback) => {
      for (const [key, value] of Object.entries(headers)) callback(value, key);
    },
  });
}