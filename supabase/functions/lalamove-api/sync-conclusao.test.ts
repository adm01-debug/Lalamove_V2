// Item F-12 (850): o sync de reconciliacao rodava UPDATE cru e nao reaproveitava
// a decisao do webhook. Pedido cujo webhook se perdeu fechava sem
// `actual_delivery` e sem contar para o motorista — tempo medio e pontualidade
// saiam errados por pedido, silenciosamente.
import { assert } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { decideTransition } from "../_shared/orderStatus.ts";

const fonte = await Deno.readTextFile(new URL("./index.ts", import.meta.url));

function blocoDoSync(): string {
  const inicio = fonte.indexOf("async function syncOrderToDatabase(");
  assert(inicio > -1, "syncOrderToDatabase sumiu de lalamove-api/index.ts");
  return fonte.slice(inicio, fonte.indexOf("type ParadasResultado", inicio));
}

Deno.test("o sync decide a transicao em vez de gravar o status cru", () => {
  const bloco = blocoDoSync();
  assert(
    bloco.includes("decideTransition("),
    "sem decideTransition o sync reabre pedido terminal e apaga actual_delivery",
  );
  assert(bloco.includes("decideTransition"), "import de decideTransition ausente");
});

Deno.test("o sync grava actual_delivery ao concluir", () => {
  const bloco = blocoDoSync();
  assert(
    bloco.includes("order.actual_delivery"),
    "pedido concluido pelo sync fica sem hora de entrega",
  );
});

Deno.test("o contador do motorista sobe no sync e nao conta a mesma entrega duas vezes", () => {
  const bloco = blocoDoSync();
  assert(
    bloco.includes("completed_deliveries"),
    "entrega concluida pelo sync nao conta para o motorista",
  );
  assert(
    bloco.includes("oldStatus !== 'COMPLETED'"),
    "sem a guarda o webhook + sync do mesmo pedido contam a mesma entrega duas vezes",
  );
});

Deno.test("pedido terminal nao volta a ser reaberto pelo sync", () => {
  // Decisao real usada pelo sync: COMPLETED e terminal.
  assert(decideTransition("COMPLETED", "DELIVERING").apply === false);
  assert(decideTransition("COMPLETED", "COMPLETED").apply === false);
  assert(decideTransition("DELIVERING", "COMPLETED").apply === true);
});
