import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";

// O cliente do Resend era construido ANTES da validacao do contrato. Sem
// RESEND_API_KEY no ambiente o construtor lanca e toda requisicao responde 500,
// inclusive corpo invalido, que precisa ser 422.
const fonte = await Deno.readTextFile(
  new URL("./index.ts", import.meta.url),
);

const posicaoValidacao = fonte.indexOf("if (!validation.ok)");
const posicaoCliente = fonte.indexOf("new Resend(");

Deno.test("new-device-alert: cliente do Resend so existe depois da validacao do contrato", () => {
  assertEquals(posicaoValidacao > 0, true, "validacao do contrato nao encontrada");
  assertEquals(posicaoCliente > 0, true, "construcao do cliente Resend nao encontrada");
  assertEquals(
    posicaoCliente > posicaoValidacao,
    true,
    "cliente do Resend e criado antes de validateContract: corpo invalido responde 500 em vez de 422",
  );
});

Deno.test("new-device-alert: chave ausente nao derruba a requisicao", () => {
  assertEquals(
    /new Resend\(Deno\.env\.get\("RESEND_API_KEY"\)!\)/.test(fonte),
    false,
    "construtor volta a lancar sem RESEND_API_KEY",
  );
  assertEquals(fonte.includes("if (!resend) throw new Error"), true);
});