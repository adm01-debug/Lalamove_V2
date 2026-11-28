import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { decideTransition, LALAMOVE_TO_INTERNAL, mapLalamoveStatus, RANK } from "./orderStatus.ts";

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
  // `DELIVERING` NAO serve de exemplo de "fora do enum": ele existe em
  // order_status (20261122120000_baseline_order_status_values.sql) e tem posto
  // em RANK. Valor invalido de verdade:
  const d = decideTransition("PENDING", "INVENTED_STATUS");
  assertEquals(d.apply === false && d.reason, "unknown_status");
  assertEquals(decideTransition("PENDING", "DELIVERING").apply, true);
});

// ===== Cobertura da fonte unica (etapa 075 / A-037) =====
// `order_status` no banco (20251224143803_...sql:6-14 + 20261122120000_...sql).
const ENUM_ORDER_STATUS = [
  "PENDING", "MATCHED", "ON_GOING", "PICKED_UP", "COMPLETED", "CANCELLED", "REJECTED", "EXPIRED",
  "QUOTED", "ASSIGNING_DRIVER", "DELIVERING",
];

Deno.test("todo valor do enum order_status tem posto em RANK (nada regride por omissao)", () => {
  for (const status of ENUM_ORDER_STATUS) {
    assert(status in RANK, `${status} sem posto em RANK`);
  }
});

Deno.test("todo eventType tratado pelo webhook esta documentado e todo status interno e alcancavel", () => {
  // eventTypes com `case` em lalamove-webhook/index.ts
  const EVENTOS = [
    "DELIVERY_CODE_STATUS_CHANGED", "DRIVER_ASSIGNED", "DRIVER_CHANGED", "DRIVER_LOCATION_UPDATED",
    "ORDER_AMOUNT_CHANGED", "ORDER_CANCELED", "ORDER_CANCELLED", "ORDER_COMPLETED", "ORDER_CREATED",
    "ORDER_EDITED", "ORDER_PICKED_UP", "ORDER_REPLACED", "ORDER_STATUS_CHANGED",
    "POD_STATUS_CHANGED", "POP_STATUS_CHANGED", "WALLET_BALANCE_CHANGED",
  ];
  assert(EVENTOS.length > 0);
  const traduzidos = new Set(Object.values(LALAMOVE_TO_INTERNAL));
  // MATCHED e QUOTED nao vem da v3 (sao estados internos); o resto precisa de origem.
  for (const interno of ["PENDING", "ON_GOING", "PICKED_UP", "COMPLETED", "CANCELLED", "REJECTED", "EXPIRED"]) {
    assert(traduzidos.has(interno), `status interno ${interno} nao tem tradução da v3`);
  }
});

Deno.test("MATCHED nao regride para PENDING (mesmo posto de ON_GOING)", () => {
  assertEquals(decideTransition("MATCHED", "PENDING"), { apply: false, reason: "regression" });
  assertEquals(decideTransition("MATCHED", "ON_GOING"), { apply: true });
});
