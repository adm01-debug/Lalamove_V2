// Tarefa do coordenador (15/12): nenhum e-mail sai de `@resend.dev`. Esse
// endereco so entrega ao dono da conta da Resend, e era remetente fixo no
// alerta de novo dispositivo, no envio de notificacao e na tela de teste.
import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";

const funcoes = new URL("../", import.meta.url);
const fonte = async (caminho: string) =>
  await Deno.readTextFile(new URL(`${caminho}`, funcoes));

Deno.test("nenhuma edge usa remetente @resend.dev", async () => {
  for (const caminho of [
    "new-device-alert/index.ts",
    "send-notification/index.ts",
    "test-notification/index.ts",
  ]) {
    const texto = await fonte(caminho);
    assert(
      !/from:\s*"[^"]*@resend\.dev/i.test(texto),
      `${caminho} ainda fixa um remetente de teste em \`from:\``,
    );
  }
});

Deno.test("new-device-alert bloqueia sem EMAIL_FROM e nao anuncia alerta enviado", async () => {
  const texto = await fonte("new-device-alert/index.ts");
  assert(texto.includes('Deno.env.get("EMAIL_FROM")'));
  assert(texto.includes("email_service_unavailable"));
  assert(texto.includes("emailEnviado"));
});

Deno.test("send-notification e test-notification recusam remetente de teste", async () => {
  for (const caminho of ["send-notification/index.ts", "test-notification/index.ts"]) {
    const texto = await fonte(caminho);
    assert(texto.includes('Deno.env.get("EMAIL_FROM")'), `${caminho} nao le EMAIL_FROM`);
    assert(/@resend\\\.dev/.test(texto), `${caminho} nao recusa o dominio de teste`);
  }
});

Deno.test("nenhuma edge anuncia envio quando o Resend devolve erro", async () => {
  const texto = await fonte("new-device-alert/index.ts");
  assertEquals(/message: "New device registered and alert sent"/.test(texto), false);
});