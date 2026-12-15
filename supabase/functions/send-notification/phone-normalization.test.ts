/**
 * Etapa 69: o telefone vindo de alert_configurations tambem tem de virar E.164.
 * Antes so a chave de dedup e o opt-out normalizavam; o valor cru ia para o
 * provedor e `(41) 99999-8888` chegava sem DDI.
 */
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { normalizePhone } from "../_shared/phone.ts";

Deno.test("telefone da configuracao ganha DDI 55 e perde a mascara", () => {
  assertEquals(normalizePhone("(41) 99999-8888"), "+5541999998888");
  assertEquals(normalizePhone("41 99999-8888"), "+5541999998888");
});

Deno.test("telefone que ja vem pontual nao e alterado", () => {
  assertEquals(normalizePhone("+5541999998888"), "+5541999998888");
  assertEquals(normalizePhone("5541999998888"), "+5541999998888");
});

Deno.test("numero inutilizavel e rejeitado para cair no log, nao no provedor", () => {
  assertEquals(normalizePhone("****"), null);
  assertEquals(normalizePhone("123"), null);
  assertEquals(normalizePhone(""), null);
});
