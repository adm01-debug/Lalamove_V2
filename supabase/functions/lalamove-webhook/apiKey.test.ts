import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { apiKeyConfere, apiKeyEsperada } from "./apiKey.ts";

Deno.test("item 181: apiKey de outra conta e recusado", () => {
  assertEquals(apiKeyConfere("pk_outra_conta", "pk_da_conta"), false);
});

Deno.test("item 181: apiKey da conta e aceito (com espacos aparados)", () => {
  assertEquals(apiKeyConfere(" pk_da_conta ", "pk_da_conta"), true);
});

Deno.test("item 181: sem chave configurada nada e recusado (HMAC continua de pe)", () => {
  assertEquals(apiKeyConfere("pk_qualquer", null), true);
});

Deno.test("item 181: corpo sem apiKey nao vira 401 sozinho", () => {
  assertEquals(apiKeyConfere(undefined, "pk_da_conta"), true);
  assertEquals(apiKeyConfere("", "pk_da_conta"), true);
});

Deno.test("item 181: variavel da conta vence o alias e espaco em branco nao conta", () => {
  assertEquals(apiKeyEsperada((n) => (n === "LALAMOVE_API_KEY" ? " pk_a " : "pk_b")), "pk_a");
  assertEquals(apiKeyEsperada((n) => (n === "LALAMOVE_API_KEY" ? "   " : "pk_b")), "pk_b");
  assertEquals(apiKeyEsperada(() => undefined), null);
});
