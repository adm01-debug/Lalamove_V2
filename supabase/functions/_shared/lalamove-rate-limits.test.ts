import { assertEquals, assertAlmostEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { readLalamoveRateLimits, readLalamoveRateLimitsFromRecord } from "./lalamove-rate-limits.ts";

Deno.test("etapa 205: le o header com sufixo de endpoint (formato real da Lalamove)", () => {
  const snap = readLalamoveRateLimitsFromRecord({
    'ratelimits-limit-getcities': '1500',
    'ratelimits-remaining-getcities': '1499',
    'ratelimits-reset-getcities': '1767225600',
  });
  assertEquals(snap?.limitTotal, 1500);
  assertEquals(snap?.limitRemaining, 1499);
  assertEquals(snap?.limitResetAt, new Date(1767225600 * 1000).toISOString());
  assertAlmostEquals(snap!.usageRatio!, 1 / 1500, 1e-9);
});

Deno.test("etapa 205: uso de 20 de 100 vira 0.94 em fracao (escala do trigger)", () => {
  const snap = readLalamoveRateLimitsFromRecord({
    'ratelimits-limit-patchweb': '100',
    'ratelimits-remaining-patchweb': '6',
    'ratelimits-reset-patchweb': '1767225600',
  });
  assertAlmostEquals(snap!.usageRatio!, 0.94, 1e-9);
});

Deno.test("etapa 205: reset em milissegundos e aceito", () => {
  const snap = readLalamoveRateLimitsFromRecord({
    'ratelimits-limit-getcities': '10',
    'ratelimits-remaining-getcities': '5',
    'ratelimits-reset-getcities': '1767225600000',
  });
  assertEquals(snap?.limitResetAt, new Date(1767225600000).toISOString());
});

Deno.test("etapa 205: header sem sufixo continua como fallback", () => {
  const snap = readLalamoveRateLimitsFromRecord({
    'ratelimits-limit': '50',
    'ratelimits-remaining': '40',
  });
  assertEquals(snap?.limitTotal, 50);
  assertEquals(snap?.limitRemaining, 40);
  assertAlmostEquals(snap!.usageRatio!, 0.2, 1e-9);
});

Deno.test("etapa 205: prefixo tem prioridade sobre a chave sem sufixo", () => {
  const snap = readLalamoveRateLimitsFromRecord({
    'ratelimits-limit': '999',
    'ratelimits-limit-getcities': '10',
  });
  assertEquals(snap?.limitTotal, 10);
});

Deno.test("etapa 205: sem header de quota devolve null", () => {
  assertEquals(readLalamoveRateLimitsFromRecord({ 'content-type': 'application/json' }), null);
});

Deno.test("etapa 205: Headers real do Deno (forEach com chave recebida) e lido", () => {
  const headers = new Headers({
    'Ratelimits-Limit-Getcities': '20',
    'Ratelimits-Remaining-Getcities': '2',
  });
  const lower = new Headers();
  headers.forEach((v, k) => lower.set(k, v));
  const snap = readLalamoveRateLimits(lower);
  assertEquals(snap?.limitTotal, 20);
  assertEquals(snap?.limitRemaining, 2);
  assertAlmostEquals(snap!.usageRatio!, 0.9, 1e-9);
});