/**
 * Item 805/809 (D-2.1-E14) - controle preventivo de taxa.
 *
 * Cada resposta da Lalamove traz `ratelimits-remaining-*` e
 * `ratelimits-reset-*`, ja gravados em `lalamove_rate_limits`
 * (`persistRateLimit`). Antes disso, ninguem lia esse dado: estourar a cota
 * dependia de levar 429 para descobrir, e o pedido do cliente no pico virava
 * erro. Aqui a ultima leitura do endpoint diz se vale a pena chamar agora.
 *
 * Regra: com cota baixa (<= 10% ou <= 2 chamadas restantes), a chamada espera
 * ate o reset informado pela Lalamove - so se essa espera couber no prazo da
 * requisicao. Se nao couber, a chamada segue e o 429 do upstream e tratado
 * pelo retry que ja existia.
 */
const COTA_BAIXA_MINIMA = 2;
const COTA_BAIXA_FRACAO = 0.1;
const ESPERA_MAXIMA_MS = 5_000;

export interface CotaRegistrada {
  limit_remaining: number | null;
  limit_reset_at: string | null;
}

/** Retorna quantos ms esperar antes de chamar o endpoint. 0 = pode chamar. */
export function calcularEsperaDeCota(
  cota: CotaRegistrada | null | undefined,
  agora: number = Date.now(),
): number {
  if (!cota || cota.limit_remaining === null) return 0;
  const resta = cota.limit_remaining;
  if (resta > COTA_BAIXA_MINIMA && resta > 0) return 0;
  if (!cota.limit_reset_at) return 0;
  const reset = Date.parse(cota.limit_reset_at);
  if (Number.isNaN(reset)) return 0;
  const espera = reset - agora;
  return espera > 0 && espera <= ESPERA_MAXIMA_MS ? espera : 0;
}

