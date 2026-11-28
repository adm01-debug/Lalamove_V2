import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { filtrarDestinatariosPermitidos } from "./recipients.ts";

Deno.test("telefone que esta na configuracao passa, mesmo escrito em outro formato", () => {
  const r = filtrarDestinatariosPermitidos("whatsapp", ["41999998888"], ["(41) 99999-8888"]);
  assertEquals(r, { ok: true, recipients: ["41999998888"] });
});

Deno.test("numero fora da configuracao e recusado", () => {
  const r = filtrarDestinatariosPermitidos("whatsapp", ["+5511988887777"], ["(41) 99999-8888"]);
  assertEquals(r.ok, false);
  if (!r.ok) assertEquals(r.mensagem.includes("+5511988887777"), true);
});

Deno.test("um destino fora da lista derruba a requisicao inteira", () => {
  const r = filtrarDestinatariosPermitidos(
    "whatsapp",
    ["41999998888", "+5511988887777"],
    ["41999998888"],
  );
  assertEquals(r.ok, false);
});

Deno.test("configuracao sem destino salvo nao e allowlist vazia: nada passa", () => {
  for (const vazio of [null, undefined, [], ["", "  "]]) {
    const r = filtrarDestinatariosPermitidos("whatsapp", ["41999998888"], vazio);
    assertEquals(r.ok, false);
  }
});

Deno.test("canal sem destinatario configuravel (slack, n8n, bitrix24) nao e filtrado", () => {
  assertEquals(filtrarDestinatariosPermitidos("slack", ["#ops"], null), {
    ok: true,
    recipients: [],
  });
  assertEquals(filtrarDestinatariosPermitidos("n8n", undefined, null), {
    ok: true,
    recipients: [],
  });
});

Deno.test("email compara sem diferenciar maiuscula nem espaco", () => {
  const r = filtrarDestinatariosPermitidos(
    "email",
    [" Operacao@Empresa.com "],
    ["operacao@empresa.com"],
  );
  assertEquals(r, { ok: true, recipients: [" Operacao@Empresa.com "] });
});

Deno.test("email fora da configuracao e recusado", () => {
  const r = filtrarDestinatariosPermitidos("email", ["outro@fora.com"], ["operacao@empresa.com"]);
  assertEquals(r.ok, false);
});

Deno.test("sem destinatario no corpo o teste e recusado com mensagem propria", () => {
  const r = filtrarDestinatariosPermitidos("whatsapp", undefined, ["41999998888"]);
  assertEquals(r.ok, false);
  if (!r.ok) assertEquals(r.mensagem.includes("Nenhum destinatário"), true);
});

// A mascara de censura (`****`) nao vira chave vazia que casaria com qualquer coisa.
Deno.test("telefone mascarado na configuracao nao autoriza numero real", () => {
  const r = filtrarDestinatariosPermitidos("whatsapp", ["41999998888"], ["****"]);
  assertEquals(r.ok, false);
});
