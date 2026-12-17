import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { destinoDaAvaliacao, prioridadeDaFila } from "./fila.ts";

const base = { autoBlocked: false, requiresManualApproval: false, riskLevel: "LOW", riskScore: 9 };

Deno.test("[F-9] revisao sem pedido vai para a fila (incidente nao se perde)", () => {
  assertEquals(destinoDaAvaliacao({ ...base, requiresManualApproval: true }), "FILA_MANUAL");
});

Deno.test("[F-9] bloqueio automatico tem precedencia sobre a fila manual", () => {
  assertEquals(
    destinoDaAvaliacao({ ...base, autoBlocked: true, requiresManualApproval: true }),
    "BLOQUEIO",
  );
});

Deno.test("[F-9] aprovado sem pendencia nao cria nada", () => {
  assertEquals(destinoDaAvaliacao(base), "NADA");
});

Deno.test("[F-9] prioridade: CRITICAL sobe para CRITICAL", () => {
  assertEquals(prioridadeDaFila("CRITICAL"), "CRITICAL");
});

Deno.test("[F-9] prioridade: HIGH sobe para HIGH", () => {
  assertEquals(prioridadeDaFila("HIGH"), "HIGH");
});

Deno.test("[F-9] prioridade: MEDIUM, LOW e desconhecido caem em MEDIUM", () => {
  for (const nivel of ["MEDIUM", "LOW", "QUALQUER"]) {
    assertEquals(prioridadeDaFila(nivel), "MEDIUM");
  }
});
