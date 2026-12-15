import { assertEquals, assertThrows } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { REMETENTE_SEGURANCA_ENV, remetenteObrigatorio } from "./emailSender.ts";

const comEnv = (v: string | undefined) => () => v;

Deno.test("remetente sem configuracao falha visivel em vez de cair no dominio de teste", () => {
  const erro = assertThrows(
    () => remetenteObrigatorio("EMAIL_FROM", comEnv(undefined)),
    Error,
  );
  assertEquals(erro.message.includes("EMAIL_FROM"), true);
});

Deno.test("remetente vazio ou so espaco tambem falha", () => {
  assertThrows(() => remetenteObrigatorio("EMAIL_FROM", comEnv("   ")), Error);
});

Deno.test("dominio de teste da Resend e recusado, com ou sem nome de exibicao", () => {
  assertThrows(() => remetenteObrigatorio("EMAIL_FROM", comEnv("onboarding@resend.dev")), Error);
  assertThrows(
    () => remetenteObrigatorio("EMAIL_FROM", comEnv("Alertas <onboarding@resend.dev>")),
    Error,
  );
});

Deno.test("endereco no dominio oficial e aceito e vem sem espaco sobrando", () => {
  const from = remetenteObrigatorio(
    REMETENTE_SEGURANCA_ENV,
    comEnv("  Lalamove Guardian <nao-responda@promobrindes.com.br>  "),
  );
  assertEquals(from, "Lalamove Guardian <nao-responda@promobrindes.com.br>");
});

Deno.test("a variavel de seguranca e lida pelo proprio nome", () => {
  let pedida = "";
  remetenteObrigatorio(REMETENTE_SEGURANCA_ENV, (k) => {
    pedida = k;
    return "x@promobrindes.com.br";
  });
  assertEquals(pedida, REMETENTE_SEGURANCA_ENV);
});
