// Etapa 123: o IP do login só pode vir do header. Se alguém voltar a ler o IP do
// corpo da requisição, o atacante escolhe qual IP será bloqueado.
import { assertEquals } from "jsr:@std/assert@1";
import { clientIp, clientUserAgent } from "./request.ts";

const headers = (init: Record<string, string>) => new Headers(init);

Deno.test("clientIp pega o primeiro endereço da cadeia do proxy", () => {
  assertEquals(clientIp(headers({ "x-forwarded-for": "203.0.113.9, 10.0.0.1" })), "203.0.113.9");
});

Deno.test("clientIp ignora o x-forwarded-for forjado quando a borda informa o IP", () => {
  assertEquals(
    clientIp(headers({ "x-forwarded-for": "1.2.3.4, 203.0.113.9", "cf-connecting-ip": "203.0.113.9" })),
    "203.0.113.9",
  );
});

Deno.test("clientIp devolve null sem header, em vez de inventar origem", () => {
  assertEquals(clientIp(headers({})), null);
});

Deno.test("clientIp descarta header absurdo (tamanho de injeção)", () => {
  assertEquals(clientIp(headers({ "x-forwarded-for": "a".repeat(200) })), null);
});

Deno.test("clientUserAgent corta em 400 caracteres e trata vazio como null", () => {
  assertEquals(clientUserAgent(headers({ "user-agent": "x".repeat(1000) }))?.length, 400);
  assertEquals(clientUserAgent(headers({})), null);
});