/**
 * Etapa 186: defesas do webhook que viviam privadas dentro do `index.ts` de
 * ~1000 linhas, inalcancaveis por teste. O comportamento e o MESMO de antes -
 * aqui so se torna exportado e testavel. Mudanca de politica (ex.: recusar corpo
 * que cairia em `ON_GOING`) e decisao do dono e fica fora deste modulo.
 */

import { encodeHex } from "https://deno.land/std@0.224.0/encoding/hex.ts";

// WebCrypto nativo (globalThis.crypto): o std@0.224.0/crypto/mod.ts carrega o
// modulo wasm deno_std_wasm_crypto, que o bundler do Supabase CLI nao empacota
// ("Unknown module") e derruba o deploy das edge functions.

// -- Rate Limiting --
export const RATE_LIMIT_WINDOW_MS = 60000;
export const RATE_LIMIT_MAX_REQUESTS = 100;
export const RATE_LIMIT_BLOCK_DURATION_MS = 300000;

export const TRUSTED_IP_PATTERNS = [
  "52.76.0.0/16", "54.251.0.0/16", "13.228.0.0/16", "18.136.0.0/16",
  "127.0.0.1", "::1",
];

export interface RateLimitState {
  count: number;
  windowStart: number;
  blocked?: boolean;
  blockedUntil?: number;
}

export interface RateLimitDecision {
  allowed: boolean;
  remaining: number;
  resetIn: number;
  blocked?: boolean;
}

function ipToNumber(ip: string): number {
  const parts = ip.split('.').map(Number);
  return (parts[0] << 24) + (parts[1] << 16) + (parts[2] << 8) + parts[3];
}

export function isIpInCidr(ip: string, cidr: string): boolean {
  if (cidr.includes('/')) {
    const [range, bits] = cidr.split('/');
    const mask = ~((1 << (32 - parseInt(bits))) - 1);
    return (ipToNumber(ip) & mask) === (ipToNumber(range) & mask);
  }
  return ip === cidr;
}

/**
 * Etapa 186: continua devolvendo apenas booleano e NAO deve virar bloqueio.
 * O comentario no index.ts (gate de 403) registra que barrar aqui derrubava o
 * handshake de registro da URL na Lalamove.
 */
export function isIpTrusted(ip: string, envTrustedIps?: string): boolean {
  const additionalIps = envTrustedIps ? envTrustedIps.split(',').map(s => s.trim()) : [];
  const allPatterns = [...TRUSTED_IP_PATTERNS, ...additionalIps];
  for (const pattern of allPatterns) {
    if (isIpInCidr(ip, pattern)) return true;
  }
  return false;
}

/**
 * Uma linha de decisao por requisicao, com o `store` injetado para o teste
 * poder exercitar janela e bloqueio sem depender de relogio global.
 */
export function checkRateLimit(
  store: Map<string, RateLimitState>,
  clientIp: string,
  now: number = Date.now(),
): RateLimitDecision {
  const record = store.get(clientIp);

  if (record?.blocked && record.blockedUntil && now < record.blockedUntil) {
    return { allowed: false, remaining: 0, resetIn: Math.ceil((record.blockedUntil - now) / 1000), blocked: true };
  }
  if (record?.blocked && record.blockedUntil && now >= record.blockedUntil) {
    store.delete(clientIp);
  }

  const existing = store.get(clientIp);
  if (!existing || (now - existing.windowStart) > RATE_LIMIT_WINDOW_MS) {
    store.set(clientIp, { count: 1, windowStart: now });
    return { allowed: true, remaining: RATE_LIMIT_MAX_REQUESTS - 1, resetIn: RATE_LIMIT_WINDOW_MS / 1000 };
  }

  existing.count++;
  if (existing.count > RATE_LIMIT_MAX_REQUESTS) {
    existing.blocked = true;
    existing.blockedUntil = now + RATE_LIMIT_BLOCK_DURATION_MS;
    return { allowed: false, remaining: 0, resetIn: RATE_LIMIT_BLOCK_DURATION_MS / 1000, blocked: true };
  }

  return { allowed: true, remaining: RATE_LIMIT_MAX_REQUESTS - existing.count, resetIn: Math.ceil((RATE_LIMIT_WINDOW_MS - (now - existing.windowStart)) / 1000) };
}

/**
 * Chave de deduplicacao estavel por conteudo: o mesmo corpo entregue duas vezes
 * (reentrega da Lalamove) produz a mesma chave e o `idempotency_key` corta a
 * segunda. Reordenacao de chaves no JSON conta como corpo diferente - e por isso
 * a comparacao e sobre o corpo cru, nao sobre o objeto.
 */
export async function computeIdempotencyKey(body: string): Promise<string> {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(body));
  return encodeHex(new Uint8Array(hash));
}