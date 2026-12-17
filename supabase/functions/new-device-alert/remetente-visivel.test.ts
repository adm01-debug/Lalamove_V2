// Tarefa do coordenador (15/12): remetente de e-mail so por configuracao.
// `_shared/emailSender.ts` garante que nada sai de `@resend.dev`, mas quem chama
// ainda podia esconder a falha. Dois defeitos corrigidos aqui:
//
// 1. `new-device-alert` anunciava "alert sent" quando o envio falhava (e o SDK
//    do Resend devolve `error` sem lancar).
// 2. `send-notification` e `test-notification` resolviam o remetente dentro do
//    `try`, entao a falta de `EMAIL_FROM` chegava como "Erro desconhecido" /
//    "Erro ao conectar" em vez do motivo real.
import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";

const raiz = new URL("../../../", import.meta.url);
const fonte = async (caminho: string) =>
  await Deno.readTextFile(new URL(`supabase/functions/${caminho}`, raiz));
const linha = (texto: string, alvo: string) => texto.split("\n").findIndex((l) => l.includes(alvo));
const indentacao = (texto: string, alvo: string) => /^\s*/.exec(texto.split("\n")[linha(texto, alvo)] ?? "")![0].length;

Deno.test("new-device-alert nao anuncia alerta enviado quando o e-mail falhou", async () => {
  const texto = await fonte("new-device-alert/index.ts");
  assert(texto.includes("emailEnviado"), "falta a marca de envio confirmado");
  assertEquals(
    texto.includes('message: "New device registered and alert sent",') ||
      texto.includes('"New device registered and alert sent",'),
    false,
    "mensagem fixa de sucesso continua na resposta",
  );
  assert(texto.includes("emailSent: emailEnviado"), "resposta nao informa se o e-mail saiu");
  assert(
    texto.includes("emailResponse?.error") || texto.includes("emailResponse.error"),
    "o `error` devolvido pelo SDK do Resend nao e checado",
  );
});

Deno.test("sendEmail resolve o remetente fora do try e devolve o motivo real", async () => {
  const texto = await fonte("send-notification/index.ts");
  const resolver = linha(texto, "remetente = remetenteObrigatorio()");
  const tentativa = linha(texto, "try {\n") >= 0 ? linha(texto, "const colorMap") : -1;
  assert(resolver > 0, "remetenteObrigatorio nao e resolvido em variavel");
  assert(
    linha(texto, "Remetente nao configurado") > 0,
    "falta o log do motivo quando o remetente nao esta configurado",
  );
  assert(linha(texto, "from: remetente,") > resolver, "`from:` ainda chama o helper dentro do try");
  assert(tentativa === -1 || resolver < linha(texto, "const colorMap"), "helper resolvido depois do corpo do try");
});

Deno.test("testEmail devolve o motivo do remetente ausente, nao erro generico", async () => {
  const texto = await fonte("test-notification/index.ts");
  const resolver = linha(texto, "remetente = remetenteObrigatorio()");
  const fetchResend = linha(texto, "https://api.resend.com/emails");
  assert(resolver > 0, "remetenteObrigatorio nao e resolvido em variavel");
  assert(resolver < fetchResend, "remetente resolvido dentro do try do fetch");
  assert(
    linha(texto, "Remetente de email nao configurado") > 0,
    "tela de teste nao recebe o motivo real",
  );
  assertEquals(indentacao(texto, "from: remetente,"), indentacao(texto, '"Authorization":'), "from fora do corpo");
});