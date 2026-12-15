import { assertEquals } from "https://deno.land/std@0.190.0/testing/asserts.ts";
import { evaluateCondition, type MotoristaDaRegra } from "./condicao.ts";

const AGORA = new Date("2026-12-05T12:00:00Z").getTime();

const motorista = (over: Partial<MotoristaDaRegra> = {}): MotoristaDaRegra => ({
  total_deliveries: 100,
  completed_deliveries: 80,
  failed_deliveries: 15,
  cancelled_deliveries: 5,
  rating: 4.2,
  risk_score: 30,
  failure_rate: 15,
  success_rate: 80,
  avg_delay_minutes: 12,
  created_at: "2026-11-05T12:00:00Z",
  ...over,
});

const regra = (field: string, operator: string, value: number) => ({ field, operator, value });

Deno.test("[888] operadores simbolicos e por extenso dao o mesmo veredito", () => {
  const d = motorista();
  assertEquals(evaluateCondition(d, 0, regra("risk_score", ">", 20)), true);
  assertEquals(evaluateCondition(d, 0, regra("risk_score", "greater_than", 20)), true);
  assertEquals(evaluateCondition(d, 0, regra("risk_score", ">", 30)), false);
  assertEquals(evaluateCondition(d, 0, regra("risk_score", ">=", 30)), true);
  assertEquals(evaluateCondition(d, 0, regra("risk_score", "<", 30)), false);
  assertEquals(evaluateCondition(d, 0, regra("risk_score", "<=", 30)), true);
  assertEquals(evaluateCondition(d, 0, regra("risk_score", "==", 30)), true);
  assertEquals(evaluateCondition(d, 0, regra("risk_score", "=", 30)), true);
  assertEquals(evaluateCondition(d, 0, regra("risk_score", "not_equals", 30)), false);
  assertEquals(evaluateCondition(d, 0, regra("risk_score", "!=", 31)), true);
});

Deno.test("[888] campo ou operador desconhecido nao casa (regra muda nao pune)", () => {
  assertEquals(evaluateCondition(motorista(), 0, regra("campo_que_nao_existe", ">", 0)), false);
  assertEquals(evaluateCondition(motorista(), 0, regra("risk_score", "aproximado", 30)), false);
  assertEquals(evaluateCondition(motorista(), 0, regra("risk_score", "contains", 3)), false);
});

Deno.test("[888] campo ausente usa o padrao neutro e nao explodes em motorista novo", () => {
  const vazio: MotoristaDaRegra = {};
  // rating padrao 5 e success_rate padrao 100: motorista novo nao cai em regra de qualidade.
  assertEquals(evaluateCondition(vazio, 0, regra("rating", "<", 3)), false);
  assertEquals(evaluateCondition(vazio, 0, regra("success_rate", "<", 90)), false);
  assertEquals(evaluateCondition(vazio, 0, regra("risk_score", ">", 0)), false);
  assertEquals(evaluateCondition(vazio, 0, regra("failure_rate", ">", 0)), false);
});

Deno.test("[888] incident_count vem do parametro, nao do motorista", () => {
  const d = motorista();
  assertEquals(evaluateCondition(d, 3, regra("incident_count", ">=", 3)), true);
  assertEquals(evaluateCondition(d, 0, regra("incident_count", ">=", 3)), false);
});

Deno.test("[A-040] completion_rate nao casa sem historico e casa com historico real", () => {
  assertEquals(evaluateCondition(motorista({ total_deliveries: 0, completed_deliveries: 0 }), 0, regra("completion_rate", "<", 50)), false);
  // 80 de 100 = 80% -> nao casa com "< 50", casa com ">= 80".
  assertEquals(evaluateCondition(motorista(), 0, regra("completion_rate", "<", 50)), false);
  assertEquals(evaluateCondition(motorista(), 0, regra("completion_rate", ">=", 80)), true);
});

Deno.test("[A-040] days_since_registration usa o relogio injetado", () => {
  assertEquals(evaluateCondition(motorista(), 0, regra("days_since_registration", "<", 30), AGORA), false);
  assertEquals(evaluateCondition(motorista(), 0, regra("days_since_registration", ">=", 30), AGORA), true);
  // Nada de data: regra nao casa em vez de tratar como "muito novo".
  assertEquals(evaluateCondition(motorista({ created_at: null }), 0, regra("days_since_registration", "<", 30), AGORA), false);
  assertEquals(evaluateCondition(motorista({ created_at: "nao e data" }), 0, regra("days_since_registration", "<", 30), AGORA), false);
});

Deno.test("[A-040] campos externos da Lalamove usam 0 quando ausentes", () => {
  const d = motorista({ external_rating: 3.1, external_total_deliveries: 40, external_success_rate: 97 });
  assertEquals(evaluateCondition(d, 0, regra("external_rating", "<", 4)), true);
  assertEquals(evaluateCondition(d, 0, regra("external_total_deliveries", ">=", 40)), true);
  assertEquals(evaluateCondition(d, 0, regra("external_success_rate", ">", 99)), false);
  assertEquals(evaluateCondition({}, 0, regra("external_rating", "<", 1)), true);
});
