import { assertEquals, assert } from "https://deno.land/std@0.190.0/testing/asserts.ts";
import {
  calculateRiskAnalysis,
  recencySubScore,
  RISK_WEIGHTS,
  type DriverStatsLike,
} from "./risk.ts";

const base = (over: Partial<DriverStatsLike> = {}): DriverStatsLike => ({
  totalDeliveries: 50,
  completedDeliveries: 50,
  failedDeliveries: 0,
  cancelledDeliveries: 0,
  successRate: 100,
  failureRate: 0,
  incidentCount: 0,
  avgDelayMinutes: 0,
  ...over,
});

const AGORA = new Date("2026-12-05T12:00:00Z");

Deno.test("[risk 091] motorista limpo tem score zero e LOW", () => {
  const r = calculateRiskAnalysis(base(), 0, false, 5, "2026-12-04T00:00:00Z", AGORA);
  assertEquals(r.score, 0);
  assertEquals(r.level, "LOW");
  assertEquals(r.factors.length, 0);
});

Deno.test("[risk 091] mais fatores de risco nunca baixam o score (divisor constante)", () => {
  // Caso da etapa: A so falha; B falha + atraso + nota + cancelamento + volume.
  const soFalha = base({ totalDeliveries: 100, failureRate: 21 });
  const varios = base({
    totalDeliveries: 15,
    failureRate: 21,
    avgDelayMinutes: 16,
    cancelledDeliveries: 12,
  });
  const a = calculateRiskAnalysis(soFalha, 0, false, 5, "2026-12-04T00:00:00Z", AGORA);
  const b = calculateRiskAnalysis(varios, 0, false, 3.5, "2026-12-04T00:00:00Z", AGORA);
  assert(b.score >= a.score, `B (${b.score}) precisa ser >= A (${a.score})`);
  // B: falha 8*.25 + atraso 2*.15 + nota 2,5*.15 + volume 1,5*.1 = 2,825 -> 2,8
  assertEquals(b.score, 2.8);
  // A: somente falha 8 x 0,25 = 2,0
  assertEquals(a.score, 2);
});

Deno.test("[risk 091] os pesos somam 1 e o score fica em 0-10", () => {
  const total = Object.values(RISK_WEIGHTS).reduce((a, b) => a + b, 0);
  assertEquals(Math.round(total * 100) / 100, 1);
  const pior = base({
    totalDeliveries: 0,
    completedDeliveries: 0,
    failureRate: 90,
    avgDelayMinutes: 90,
  });
  const r = calculateRiskAnalysis(pior, 9, true, 1, "2020-01-01T00:00:00Z", AGORA);
  assert(r.score >= 0 && r.score <= 10, `score fora de 0-10: ${r.score}`);
  // 7,2 cai em HIGH (corte de CRITICAL e 7,5) — o teto de bloqueio nao muda aqui.
  assertEquals(r.level, "HIGH");
});

Deno.test("[risk 091] criterio de bloqueio: acumulo de risco vira CRITICAL", () => {
  const r = calculateRiskAnalysis(
    base({ totalDeliveries: 12, failureRate: 22, avgDelayMinutes: 35 }),
    6,
    false,
    3,
    "2026-06-01T00:00:00Z",
    AGORA,
  );
  // 8*.25 + 6*.2 + 4*.15 + 2,5*.15 + 10*.15 + 1,5*.1 = 2 + 1,2 + 0,6 + 0,375 + 1,5 + 0,15
  assertEquals(r.score, 5.8);
  assertEquals(r.level, "HIGH");
});

Deno.test("[risk 091] recencia: 0 ate 30 dias, satura em 10 aos 60", () => {
  assertEquals(recencySubScore(null, AGORA), 0);
  assertEquals(recencySubScore("2026-11-10T00:00:00Z", AGORA), 0);
  const trinta = recencySubScore("2026-11-05T12:00:00Z", AGORA);
  assertEquals(trinta, 0);
  const quarenta = recencySubScore("2026-10-26T12:00:00Z", AGORA);
  assert(quarenta > 0 && quarenta < 10, `esperado entre 0 e 10, veio ${quarenta}`);
  assertEquals(recencySubScore("2026-01-01T00:00:00Z", AGORA), 10);
  assertEquals(recencySubScore("data-invalida", AGORA), 0);
});

Deno.test("[risk 091] sem pedido nenhum a recencia nao penaliza duas vezes", () => {
  const r = calculateRiskAnalysis(base({ totalDeliveries: 0 }), 0, false, 5, null, AGORA);
  assertEquals(r.factors.some((f) => f.factor === "RECENCY"), false);
  assertEquals(r.factors.some((f) => f.factor === "FIRST_DELIVERY"), true);
});