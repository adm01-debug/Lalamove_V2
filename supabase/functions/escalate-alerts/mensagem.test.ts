import { assertEquals } from "https://deno.land/std@0.190.0/testing/asserts.ts";
import {
  corpoEscalonado,
  payloadEscalonado,
  PREFIXO_ESCALONADO,
  tituloEscalonado,
  type AlertaPendente,
} from "./mensagem.ts";

const alerta = (p: Partial<AlertaPendente> = {}): AlertaPendente => ({
  alert_id: "a1",
  alert_type: "DRIVER_STALLED",
  severity: "CRITICAL",
  title: "Motorista parado",
  message: "Parado há 40 min",
  order_id: "o1",
  driver_id: "d1",
  created_at: "2026-12-17T00:00:00Z",
  escalation_after_seconds: 900,
  ...p,
});

Deno.test("tituloEscalonado: marca o alerta como escalonado", () => {
  assertEquals(tituloEscalonado("Motorista parado"), `${PREFIXO_ESCALONADO} Motorista parado`);
});

Deno.test("tituloEscalonado: reentrega nao empilha prefixo", () => {
  const uma = tituloEscalonado("Motorista parado");
  assertEquals(tituloEscalonado(uma), uma);
});

Deno.test("tituloEscalonado: titulo vazio nao gera prefixo solto com sobra", () => {
  assertEquals(tituloEscalonado("   "), PREFIXO_ESCALONADO);
});

Deno.test("corpoEscalonado: prazo em minutos quando arredonda", () => {
  assertEquals(corpoEscalonado(alerta({ escalation_after_seconds: 900 })).includes("prazo de 15min"), true);
});

Deno.test("corpoEscalonado: prazo em horas quando arredonda", () => {
  assertEquals(corpoEscalonado(alerta({ escalation_after_seconds: 7200 })).includes("prazo de 2h"), true);
});

Deno.test("corpoEscalonado: prazo quebrado fica em segundos", () => {
  assertEquals(corpoEscalonado(alerta({ escalation_after_seconds: 95 })).includes("prazo de 95s"), true);
});

Deno.test("corpoEscalonado: prazo ausente/zero nao vira NaN na tela", () => {
  const c = corpoEscalonado(alerta({ escalation_after_seconds: 0 }));
  assertEquals(c.includes("NaN"), false);
  assertEquals(c.includes("prazo de 0s"), true);
});

Deno.test("corpoEscalonado: preserva o texto original do alerta", () => {
  assertEquals(corpoEscalonado(alerta()).startsWith("Parado há 40 min"), true);
});

Deno.test("payloadEscalonado: marca is_escalation e mantem vinculos do pedido", () => {
  const p = payloadEscalonado(alerta());
  assertEquals(p.is_escalation, true);
  assertEquals(p.alert_id, "a1");
  assertEquals(p.order_id, "o1");
  assertEquals(p.driver_id, "d1");
  assertEquals(p.severity, "CRITICAL");
});
