import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { decideTransition, efeitosDoStatus, mapLalamoveStatus } from "./orderStatus.ts";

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


Deno.test("efeitosDoStatus: status da v3 desdobra nos efeitos que estavam orfaos", () => {
  assertEquals(efeitosDoStatus("PICKED_UP"), ["coleta"]);
  assertEquals(efeitosDoStatus("COMPLETED"), ["conclusao"]);
  assertEquals(efeitosDoStatus("CANCELLED"), ["cancelamento"]);
});

Deno.test("efeitosDoStatus: status intermediario nao dispara efeito nenhum", () => {
  assertEquals(efeitosDoStatus("ON_GOING"), []);
  assertEquals(efeitosDoStatus("PENDING"), []);
  assertEquals(efeitosDoStatus("MATCHED"), []);
});

Deno.test("cadeia completa: o que a Lalamove manda vira o efeito esperado", () => {
  // a v3 manda o status cru dentro de ORDER_STATUS_CHANGED
  assertEquals(efeitosDoStatus(mapLalamoveStatus("COMPLETED")!), ["conclusao"]);
  assertEquals(efeitosDoStatus(mapLalamoveStatus("CANCELED")!), ["cancelamento"]);
  assertEquals(efeitosDoStatus(mapLalamoveStatus("CANCELLED")!), ["cancelamento"]);
  assertEquals(efeitosDoStatus(mapLalamoveStatus("PICKED_UP")!), ["coleta"]);
  assertEquals(efeitosDoStatus(mapLalamoveStatus("ON_GOING")!), []);
});
