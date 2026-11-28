import { assertEquals, assert } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  clientIp,
  createLimiter,
  MAX_EMAIL_PER_WINDOW,
  MAX_IP_PER_WINDOW,
  normalizeEmail,
  WINDOW_MS,
} from "./rules.ts";

Deno.test("normalizeEmail: caixa, espacos e formato", () => {
  assertEquals(normalizeEmail("  Fulano@Exemplo.COM "), "fulano@exemplo.com");
  assertEquals(normalizeEmail("a@b.co"), "a@b.co");
  assertEquals(normalizeEmail(null), null);
  assertEquals(normalizeEmail(42), null);
  assertEquals(normalizeEmail(""), null);
  assertEquals(normalizeEmail("   "), null);
  assertEquals(normalizeEmail("sem-arroba.com"), null);
  assertEquals(normalizeEmail("user@dominio"), null);
  assertEquals(normalizeEmail("user@dominio.c"), null);
  assertEquals(normalizeEmail(`${"a".repeat(250)}@b.co`), null);
});

Deno.test("normalizeEmail aceita acento e mais na parte local", () => {
  assertEquals(normalizeEmail("joao+teste@empresa.com.br"), "joao+teste@empresa.com.br");
  assertEquals(normalizeEmail("joaquim.ataides@empresa.com"), "joaquim.ataides@empresa.com");
});

Deno.test("createLimiter bloqueia depois do teto e libera na janela seguinte", () => {
  let agora = 1_000_000;
  const aceita = createLimiter(3, 1000, () => agora);
  assert(aceita("1.2.3.4"));
  assert(aceita("1.2.3.4"));
  assert(aceita("1.2.3.4"));
  assertEquals(aceita("1.2.3.4"), false);
  // outro IP nao e afetado
  assert(aceita("5.6.7.8"));
  // passou a janela
  agora += 1001;
  assert(aceita("1.2.3.4"));
});

Deno.test("createLimiter: chave separada por e-mail nao interfere no IP", () => {
  const porEmail = createLimiter(MAX_EMAIL_PER_WINDOW, WINDOW_MS);
  assert(porEmail("a@b.co"));
  assert(porEmail("a@b.co"));
  assertEquals(porEmail("a@b.co"), false);
  assert(porEmail("outro@b.co"));
});

Deno.test("createLimiter: teto de IP e o configurado", () => {
  const porIp = createLimiter(MAX_IP_PER_WINDOW, WINDOW_MS);
  for (let i = 0; i < MAX_IP_PER_WINDOW; i++) assert(porIp("9.9.9.9"), `requisicao ${i + 1}`);
  assertEquals(porIp("9.9.9.9"), false);
});

Deno.test("clientIp: X-Forwarded-For, CDN e ausencia", () => {
  assertEquals(clientIp(new Headers({ "x-forwarded-for": "1.1.1.1, 2.2.2.2" })), "1.1.1.1");
  assertEquals(clientIp(new Headers({ "cf-connecting-ip": "3.3.3.3" })), "3.3.3.3");
  assertEquals(clientIp(new Headers()), null);
  assertEquals(clientIp(new Headers({ "x-forwarded-for": "   " })), null);
});
