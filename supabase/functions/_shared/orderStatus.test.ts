import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { decideTransition, mapLalamoveStatus, statusPodeAvancar, UAPI_TO_INTERNAL } from "./orderStatus.ts";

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

Deno.test("UAPI_TO_INTERNAL so devolve valores que o enum order_status aceita", () => {
  // O enum (20251224143803 + 20261122120000) tem CANCELLED com dois L.
  // A versao anterior deste mapa vivia em lalamove-uapi/import-status.ts e
  // devolvia "CANCELED": importar pedido cancelado pela UAPI falhava com
  // invalid input value for enum order_status (22P02) e o pedido nunca entrava.
  const aceitos = new Set([
    "PENDING", "MATCHED", "ON_GOING", "PICKED_UP", "COMPLETED",
    "CANCELLED", "REJECTED", "EXPIRED", "QUOTED", "ASSIGNING_DRIVER", "DELIVERING",
  ]);
  for (const [codigo, status] of Object.entries(UAPI_TO_INTERNAL)) {
    assertEquals(aceitos.has(status), true, `codigo UAPI ${codigo} -> ${status} nao existe no enum`);
  }
  assertEquals(UAPI_TO_INTERNAL[3], "CANCELLED");
});

Deno.test("statusPodeAvancar: nao regride, nao sai de terminal, ignorar codigo desconhecido", () => {
  assertEquals(statusPodeAvancar("ON_GOING", 2), { avanca: true, status: "COMPLETED" });
  assertEquals(statusPodeAvancar("COMPLETED", 1).avanca, false);
  assertEquals(statusPodeAvancar("CANCELLED", 1).avanca, false);
  assertEquals(statusPodeAvancar(null, 0), { avanca: true, status: "ASSIGNING_DRIVER" });
  assertEquals(statusPodeAvancar("PENDING", 99), { avanca: false, status: undefined });
  assertEquals(statusPodeAvancar("PENDING", undefined), { avanca: false, status: undefined });
});
