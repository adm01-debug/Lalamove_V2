import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { destinoDaAvaliacao, prioridadeDaFila, resultadoDaFila } from "./fila.ts";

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

Deno.test("[E016] pendencia repetida (23505) nao e falha nem alerta novo", () => {
  assertEquals(resultadoDaFila(null), "CRIADA");
  assertEquals(resultadoDaFila({ code: "23505" }), "JA_PENDENTE");
  assertEquals(resultadoDaFila({ code: "42P10" }), "FALHOU");
});

// O indice unico da fila e parcial: ON CONFLICT sem o predicado falha com 42P10
// (provado em supabase/tests/fila_aprovacao.test.sql) e a pendencia nunca nascia.
Deno.test("[E016] a fila e gravada por insert, nao por upsert", async () => {
  const fonte = await Deno.readTextFile(new URL("./index.ts", import.meta.url));
  const inicio = fonte.indexOf(".from('driver_approval_queue')");
  assertEquals(inicio > -1, true);
  assertEquals(fonte.slice(inicio, inicio + 80).includes(".insert({"), true);
});
