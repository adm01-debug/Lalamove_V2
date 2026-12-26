import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { statusPodeAvancar, UAPI_STATUS_PARA_LOCAL } from "./import-status.ts";

Deno.test("[bulk-import] pedido novo (sem status) aceita o status mapeado da UAPI", () => {
  assertEquals(statusPodeAvancar(null, 1), { avanca: true, status: "ON_GOING" });
});

Deno.test("[bulk-import] PICKED_UP não regride para ON_GOING vindo da UAPI", () => {
  // C-009: antes, o upsert gravava statusMap[1] = 'ON_GOING' por cima.
  assertEquals(statusPodeAvancar("PICKED_UP", 1).avanca, false);
});

Deno.test("[bulk-import] DELIVERING não regride para ASSIGNING_DRIVER", () => {
  assertEquals(statusPodeAvancar("DELIVERING", 0).avanca, false);
});

Deno.test("[bulk-import] COMPLETED é terminal: não é sobrescrito", () => {
  assertEquals(statusPodeAvancar("COMPLETED", 1).avanca, false);
  assertEquals(statusPodeAvancar("COMPLETED", 3).avanca, false);
});

Deno.test("[bulk-import] ON_GOING avança para COMPLETED", () => {
  assertEquals(statusPodeAvancar("ON_GOING", 2), { avanca: true, status: "COMPLETED" });
});

Deno.test("[bulk-import] código desconhecido da UAPI não mexe na coluna", () => {
  assertEquals(statusPodeAvancar("ON_GOING", 99), { avanca: false, status: undefined });
  assertEquals(statusPodeAvancar("ON_GOING", undefined), { avanca: false, status: undefined });
});

Deno.test("[bulk-import] o mapa da UAPI só tem os 4 códigos confirmados", () => {
  assertEquals(Object.keys(UAPI_STATUS_PARA_LOCAL).sort(), ["0", "1", "2", "3"]);
});

Deno.test("[bulk-import] cancelado da UAPI usa a grafia do enum order_status (CANCELLED)", () => {
  // Com "CANCELED" o insert em lalamove_orders.status (enum order_status) falhava.
  assertEquals(UAPI_STATUS_PARA_LOCAL[3], "CANCELLED");
  assertEquals(statusPodeAvancar("ON_GOING", 3), { avanca: true, status: "CANCELLED" });
});

Deno.test("[bulk-import] CANCELLED gravado no banco é terminal", () => {
  assertEquals(statusPodeAvancar("CANCELLED", 1).avanca, false);
  assertEquals(statusPodeAvancar("CANCELLED", 2).avanca, false);
});

Deno.test("[bulk-import] MATCHED e QUOTED avançam para ON_GOING", () => {
  assertEquals(statusPodeAvancar("MATCHED", 1), { avanca: true, status: "ON_GOING" });
  assertEquals(statusPodeAvancar("QUOTED", 1), { avanca: true, status: "ON_GOING" });
});
