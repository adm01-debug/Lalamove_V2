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
  assert(inicio > 0 && fim > inicio, "os cases cancel e priority-fee mudaram de lugar");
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
});

Deno.test("cancel pelo painel alerta a equipe (alerts + send-notification)", () => {
  const bloco = blocoCancel();
  assert(
    bloco.includes("from('alerts')"),
    "sem a linha em alerts o cancelamento nao aparece no painel nem no telefone",
  );
  assert(
    bloco.includes("/functions/v1/send-notification"),
    "o alerta so vira mensagem quando send-notification e chamado",
  );
});

Deno.test("aviso e acessorio: roda depois do UPDATE e dentro de try/catch", () => {
  const bloco = blocoCancel();
  const posUpdate = bloco.indexOf("cancelUpdateError");
  const posAviso = bloco.indexOf("notifyDriver(supabase");
  assert(posUpdate > 0 && posAviso > posUpdate, "o aviso nao pode rodar antes da gravacao local");
  const tryAntes = bloco.lastIndexOf("try {", posAviso);
  assert(tryAntes > posUpdate, "o aviso precisa estar dentro de try: falha de mensagem nao derruba o cancelamento");
  assert(
    bloco.indexOf("catch (avisoError)", posAviso) > posAviso,
    "o try do aviso precisa de catch — sem ele a excecao sobe e o operador ve erro depois do cancelamento",
  );});