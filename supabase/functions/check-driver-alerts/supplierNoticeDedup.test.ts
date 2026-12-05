// Etapa 220: aviso ao fornecedor nao pode sair a cada oscilacao parado/andando.
import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";

/** Chave extraida de check-driver-alerts/index.ts (mesma expressao da edge). */
const chave = (orderId: string, quando: Date) =>
  `SUPPLIER_DELAY_NOTICE:${orderId}:${quando.toISOString().slice(0, 13)}`;

Deno.test("dois ciclos dentro da mesma hora usam a mesma chave", () => {
  const a = chave("ordem-1", new Date("2026-12-03T12:01:00Z"));
  const b = chave("ordem-1", new Date("2026-12-03T12:58:00Z"));
  assertEquals(a, b);
  assertEquals(a, "SUPPLIER_DELAY_NOTICE:ordem-1:2026-12-03T12");
});

Deno.test("hora seguinte reabre o aviso (fornecedor e avisado de novo no atraso)", () => {
  const antes = chave("ordem-1", new Date("2026-12-03T12:59:00Z"));
  const depois = chave("ordem-1", new Date("2026-12-03T13:00:00Z"));
  assert(antes !== depois);
});

Deno.test("pedidos diferentes nao se silenciam entre si", () => {
  const p1 = chave("ordem-1", new Date("2026-12-03T12:30:00Z"));
  const p2 = chave("ordem-2", new Date("2026-12-03T12:30:00Z"));
  assert(p1 !== p2);
});

Deno.test("a chave e por pedido, nunca global", () => {
  assert(chave("ordem-1", new Date()).startsWith("SUPPLIER_DELAY_NOTICE:ordem-1:"));
});
