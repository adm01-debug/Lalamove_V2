// Item 843: cancelar pelo painel nao avisava ninguem. O webhook avisa o
// motorista e a equipe em `efeitoCancelled`, mas o `case 'cancel'` daqui
// gravava o status e parava — o motorista seguia para uma coleta que nao
// existia mais e nenhum alerta chegava ao painel/telefone.
import { assert } from "https://deno.land/std@0.224.0/assert/mod.ts";

const fonte = await Deno.readTextFile(
  new URL("./index.ts", import.meta.url),
);

/** Recorte do case de cancelamento, entre ele e o case vizinho. */
function blocoCancel(): string {
  const inicio = fonte.indexOf("case 'cancel'");
  const fim = fonte.indexOf("case 'priority-fee'");
  assert(
    inicio > 0 && fim > inicio,
    "os cases cancel e priority-fee mudaram de lugar",
  );
  return fonte.slice(inicio, fim);
}

Deno.test("cancel pelo painel avisa o motorista (ORDER_CANCELLED)", () => {
  const bloco = blocoCancel();
  assert(
    bloco.includes("notifyDriver(supabase"),
    "o case 'cancel' precisa chamar notifyDriver, senao o motorista nao recebe o aviso",
  );
  assert(
    bloco.includes("event: 'ORDER_CANCELLED'"),
    "o evento precisa ser ORDER_CANCELLED, o mesmo que o webhook usa",
  );
  assert(
    bloco.split("notifyDriver(supabase").length - 1 === 1,
    "aviso duplicado: o motorista receberia a mesma mensagem duas vezes",
  );
});

Deno.test("cancel pelo painel alerta a equipe (alerts + fila de notificacao)", () => {
  const bloco = blocoCancel();
  // Item 846: a gravacao e o despacho passam pelo helper, que insere em alerts e
  // enfileira o job de `notification` (drenado pelo process-job-queue para
  // `send-notification`). O fetch sincrono a edge foi removido de proposito:
  // prendia o cancelamento na lentidao do envio (AI-B19/DT-06).
  assert(
    bloco.includes("gravarAlertaComDespacho("),
    "sem a linha em alerts o cancelamento nao aparece no painel nem no telefone",
  );
  assert(
    fonte.includes("enfileirarNotificacao("),
    "o alerta so vira mensagem quando a fila de notificacao e chamada",
  );
  assert(
    !bloco.includes("/functions/v1/send-notification"),
    "o cancelamento nao pode voltar a chamar send-notification de forma sincrona",
  );
});

Deno.test("aviso e acessorio: roda depois do UPDATE e dentro de try/catch", () => {
  const bloco = blocoCancel();
  const posUpdate = bloco.indexOf("cancelUpdateError");
  const posAviso = bloco.indexOf("notifyDriver(supabase");
  assert(
    posUpdate > 0 && posAviso > posUpdate,
    "o aviso nao pode rodar antes da gravacao local",
  );
  const tryAntes = bloco.lastIndexOf("try {", posAviso);
  assert(
    tryAntes > posUpdate,
    "o aviso precisa estar dentro de try: falha de mensagem nao derruba o cancelamento",
  );
  assert(
    bloco.includes("catch (erro)"),
    "o try do aviso precisa de catch — sem ele a excecao sobe e o operador ve erro depois do cancelamento",
  );
});

Deno.test("aviso nao fica preso ao ramo de falha do UPDATE", () => {
  const bloco = blocoCancel();
  const posIf = bloco.indexOf("if (cancelUpdateError)");
  const posAviso = bloco.indexOf("notifyDriver(supabase");
  assert(posIf > 0, "o if do cancelUpdateError sumiu do cancelamento");
  // O if de erro fecha antes do aviso: ele roda no caminho de sucesso, nao
  // dentro do tratamento de falha (que ja levanta alerta CRITICO proprio).
  assert(
    posAviso > posIf,
    "o aviso esta antes do tratamento de erro: seria pulado no caminho feliz",
  );
  assert(
    bloco.slice(posIf, posAviso).includes("db_sync: false,"),
    "o aviso tem de rodar depois do ramo de falha, e nao dentro dele",
  );
});
