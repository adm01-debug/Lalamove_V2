/**
 * Etapa 186: replay, idempotencia, rate limit e confianca de IP do webhook da
 * Lalamove. Antes deste arquivo, essas defesas viviam privadas no `index.ts` e
 * nenhum teste as exercitava " so o HMAC era testado.
 *
 * Nenhum caso aqui altera politica: todos fixam o comportamento que ja esta em
 * producao, para que uma edicao futura que mude o resultado apareca vermelha.
 */
import { assertEquals, assertNotEquals } from "https://deno.land/std@0.190.0/testing/asserts.ts";
import {
  RATE_LIMIT_MAX_REQUESTS,
  RATE_LIMIT_WINDOW_MS,
  RATE_LIMIT_BLOCK_DURATION_MS,
  checkRateLimit,
  computeIdempotencyKey,
  isIpInCidr,
  isIpTrusted,
  type RateLimitState,
} from "./replay.ts";

// "" Chave de idempotencia (reentrega da Lalamove) ""

Deno.test("[idempotencia] o mesmo corpo entregue duas vezes gera a mesma chave", async () => {
  const corpo = JSON.stringify({ event_id: "e1", orderId: "o1", status: "COMPLETED" });
  const a = await computeIdempotencyKey(corpo);
  const b = await computeIdempotencyKey(corpo);
  assertEquals(a, b, "reentrega identica precisa cair no mesmo idempotency_key");
});

Deno.test("[idempotencia] qualquer byte diferente muda a chave", async () => {
  const a = await computeIdempotencyKey(JSON.stringify({ orderId: "o1", status: "COMPLETED" }));
  const b = await computeIdempotencyKey(JSON.stringify({ orderId: "o1", status: "CANCELED" }));
  assertNotEquals(a, b, "corpo diferente nao pode ser deduplicado como a mesma entrega");
});

Deno.test("[idempotencia] a chave e SHA-256 em hexadecimal (64 chars)", async () => {
  const k = await computeIdempotencyKey("{}");
  assertEquals(k.length, 64);
  assertEquals(/^[0-9a-f]{64}$/.test(k), true);
});

Deno.test("[idempotencia] corpo vazio e aceito e tem chave estavel", async () => {
  const a = await computeIdempotencyKey("");
  const b = await computeIdempotencyKey("");
  assertEquals(a, b);
  assertEquals(a.length, 64);
});

// "" Rate limit por IP ""

Deno.test("[rate limit] a primeira requisicao de um IP novo e liberada", () => {
  const store = new Map<string, RateLimitState>();
  const r = checkRateLimit(store, "1.2.3.4", 1_000);
  assertEquals(r.allowed, true);
  assertEquals(r.remaining, RATE_LIMIT_MAX_REQUESTS - 1);
});

Deno.test("[rate limit] a requisicao de numero MAX+1 bloqueia o IP", () => {
  const store = new Map<string, RateLimitState>();
  const agora = 1_000;
  for (let i = 0; i < RATE_LIMIT_MAX_REQUESTS; i++) {
    assertEquals(checkRateLimit(store, "1.2.3.4", agora).allowed, true, `requisicao ${i + 1} deveria passar`);
  }
  const estourou = checkRateLimit(store, "1.2.3.4", agora);
  assertEquals(estourou.allowed, false);
  assertEquals(estourou.blocked, true);
  assertEquals(estourou.resetIn, RATE_LIMIT_BLOCK_DURATION_MS / 1000);
});

Deno.test("[rate limit] o bloqueio dura BLOCK_DURATION e depois libera", () => {
  const store = new Map<string, RateLimitState>();
  for (let i = 0; i <= RATE_LIMIT_MAX_REQUESTS; i++) checkRateLimit(store, "5.6.7.8", 1_000);

  const dentro = checkRateLimit(store, "5.6.7.8", 1_000 + RATE_LIMIT_BLOCK_DURATION_MS - 1);
  assertEquals(dentro.allowed, false, "ainda dentro da janela de bloqueio");

  const depois = checkRateLimit(store, "5.6.7.8", 1_000 + RATE_LIMIT_BLOCK_DURATION_MS + 1);
  assertEquals(depois.allowed, true, "passado o bloqueio, o IP volta a ser atendido");
});

Deno.test("[rate limit] virar a janela de 1 min zera o contador", () => {
  const store = new Map<string, RateLimitState>();
  const agora = 10_000;
  for (let i = 0; i < RATE_LIMIT_MAX_REQUESTS; i++) checkRateLimit(store, "9.9.9.9", agora);
  assertEquals(checkRateLimit(store, "9.9.9.9", agora + RATE_LIMIT_WINDOW_MS + 1).allowed, true);
});

Deno.test("[rate limit] o contador e por IP: um IP barrado nao barra outro", () => {
  const store = new Map<string, RateLimitState>();
  for (let i = 0; i <= RATE_LIMIT_MAX_REQUESTS; i++) checkRateLimit(store, "1.1.1.1", 1_000);
  assertEquals(checkRateLimit(store, "1.1.1.1", 1_000).allowed, false);
  assertEquals(checkRateLimit(store, "2.2.2.2", 1_000).allowed, true);
});

// "" IP confiavel (apenas valor de retorno; NAO bloqueia) ""

Deno.test("[ip] os ranges da AWS usados pela Lalamove sao confiaveis", () => {
  assertEquals(isIpTrusted("52.76.1.2"), true);
  assertEquals(isIpTrusted("13.228.200.7"), true);
  assertEquals(isIpTrusted("127.0.0.1"), true);
  assertEquals(isIpTrusted("::1"), true);
});

Deno.test("[ip] IP fora dos ranges nao e confiavel (e mesmo assim o webhook responde)", () => {
  assertEquals(isIpTrusted("8.8.8.8"), false);
  assertEquals(isIpTrusted("177.10.20.30"), false);
});

Deno.test("[ip] LALAMOVE_TRUSTED_IPS acrescenta ranges sem remover os padrao", () => {
  assertEquals(isIpTrusted("200.1.2.3"), false);
  assertEquals(isIpTrusted("200.1.2.3", "200.1.2.0/24"), true);
  assertEquals(isIpTrusted("200.1.2.3", "10.0.0.0/8, 200.1.2.0/24"), true, "lista separada por virgula com espaco");
  assertEquals(isIpTrusted("52.76.1.2", "10.0.0.0/8"), true, "os padroes continuam valendo junto do env");
});

Deno.test("[ip] isIpInCidr acerta mascara /16 e /24", () => {
  assertEquals(isIpInCidr("10.1.200.3", "10.1.0.0/16"), true);
  assertEquals(isIpInCidr("10.2.200.3", "10.1.0.0/16"), false);
  assertEquals(isIpInCidr("192.168.0.50", "192.168.0.0/24"), true);
  assertEquals(isIpInCidr("192.168.1.50", "192.168.0.0/24"), false);
});