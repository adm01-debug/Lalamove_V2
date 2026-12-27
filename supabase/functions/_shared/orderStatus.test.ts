import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { decideTransition, mapLalamoveStatus } from "./orderStatus.ts";
import { STATUS_FINISHED, STATUS_LIVE } from "./order-status-vocabulary.ts";

Deno.test("mapLalamoveStatus: DELIVERING vira ON_GOING (nao um terceiro nome)", () => {
  assertEquals(mapLalamoveStatus("DELIVERING"), "ON_GOING");
  assertEquals(mapLalamoveStatus("on_going"), "ON_GOING");
  assertEquals(mapLalamoveStatus("CANCELED"), "CANCELLED");
});

Deno.test("mapLalamoveStatus: desconhecido devolve null em vez de 'ON_GOING'", () => {
  assertEquals(mapLalamoveStatus("WHATEVER_NEW"), null);
  assertEquals(mapLalamoveStatus(undefined), null);
  assertEquals(mapLalamoveStatus("  "), null);
});

Deno.test("decideTransition: evento atrasado nao reabre pedido entregue", () => {
  const d = decideTransition("COMPLETED", "ON_GOING");
  assertEquals(d.apply, false);
  assertEquals(d.apply === false && d.reason, "terminal");
});

Deno.test("decideTransition: cancelado nao volta para em transito", () => {
  const d = decideTransition("CANCELLED", "ON_GOING");
  assertEquals(d.apply === false && d.reason, "terminal");
});

Deno.test("decideTransition: regressao de posto e ignorada", () => {
  const d = decideTransition("PICKED_UP", "ON_GOING");
  assertEquals(d.apply === false && d.reason, "regression");
});

Deno.test("decideTransition: avanca no fluxo feliz", () => {
  assertEquals(decideTransition("PENDING", "ON_GOING").apply, true);
  assertEquals(decideTransition("ON_GOING", "PICKED_UP").apply, true);
  assertEquals(decideTransition("PICKED_UP", "COMPLETED").apply, true);
});

Deno.test("decideTransition: previousStatus divergente = evento fora de ordem", () => {
  // estado atual PENDING, Lalamove diz que antes era ON_GOING -> atrasado
  const d = decideTransition("PENDING", "PICKED_UP", "ON_GOING");
  assertEquals(d.apply === false && d.reason, "previous_status_mismatch");
});

Deno.test("decideTransition: previousStatus coerente deixa passar", () => {
  assertEquals(decideTransition("ON_GOING", "PICKED_UP", "ON_GOING").apply, true);
});

Deno.test("decideTransition: sem oldStatus (SELECT falhou) ainda aplica", () => {
  // Com oldStatus null nao ha filtro no UPDATE — era o bug do .eq('status', null).
  assertEquals(decideTransition(null, "ON_GOING").apply, true);
});

Deno.test("decideTransition: mesmo status e status fora do enum nao aplicam", () => {
  assertEquals(decideTransition("ON_GOING", "ON_GOING").apply, false);
  const d = decideTransition("PENDING", "DELIVERING");
  assertEquals(d.apply === false && d.reason, "unknown_status");
});

Deno.test("decideTransition: pedido em ASSIGNING_DRIVER/MATCHED aceita o ON_GOING da Lalamove", () => {
  // O app grava ASSIGNING_DRIVER no pedido e a traducao do previousStatus da
  // PENDING: comparar o nome descartava o aceite de todo pedido criado aqui.
  assertEquals(decideTransition("ASSIGNING_DRIVER", "ON_GOING", "ASSIGNING_DRIVER").apply, true);
  assertEquals(decideTransition("MATCHED", "ON_GOING", "ASSIGNING_DRIVER").apply, true);
  assertEquals(decideTransition("ASSIGNING_DRIVER", "CANCELLED", "ASSIGNING_DRIVER").apply, true);
});

Deno.test("decideTransition: DELIVERING gravado nao regride para ON_GOING e conclui", () => {
  const d = decideTransition("DELIVERING", "ON_GOING");
  assertEquals(d.apply === false && d.reason, "regression");
  assertEquals(decideTransition("DELIVERING", "COMPLETED", "PICKED_UP").apply, true);
});

Deno.test("decideTransition: status atual fora do enum nao aplica", () => {
  const d = decideTransition("VALOR_NOVO", "ON_GOING");
  assertEquals(d.apply === false && d.reason, "unknown_status");
});

Deno.test("decideTransition: nenhum status do vocabulario e desconhecido como atual", () => {
  for (const atual of [...STATUS_LIVE, ...STATUS_FINISHED]) {
    const d = decideTransition(atual, "COMPLETED");
    assertEquals(d.apply === false && d.reason === "unknown_status", false, atual);
  }
});
