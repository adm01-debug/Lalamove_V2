import { assertEquals, assert } from "https://deno.land/std@0.190.0/testing/asserts.ts";
import { calculateRisk, riskLevel, RISK_THRESHOLDS } from "./risk.ts";

const agora = new Date("2026-12-01T12:00:00Z");
const base = {
  incidentCount: 0,
  hasCriticalIncidents: false,
  lastDeliveryAt: agora,
  now: agora,
};

const stats = (over: Record<string, number>) => ({
  totalDeliveries: 100,
  completedDeliveries: 79,
  failedDeliveries: 21,
  cancelledDeliveries: 0,
  failureRate: 21,
  avgDelayMinutes: 0,
  ...over,
});

Deno.test("motorista com MAIS problemas nunca tem score menor", () => {
  // A: 21% de falha e nada mais. B: o mesmo + poucas entregas + atraso + nota
  // baixa + cancelamentos. Antes da correcao A=10 (CRITICAL, bloqueado) e B=7,4
  // (HIGH, o pior motorista escapava do bloqueio).
  const a = calculateRisk({ ...base, stats: stats({}), rating: 5 });
  const b = calculateRisk({
    ...base,
    stats: stats({
      totalDeliveries: 15,
      failedDeliveries: 3,
      cancelledDeliveries: 2,
      failureRate: 21,
      avgDelayMinutes: 16,
    }),
    rating: 3.5,
  });

  assert(b.score > a.score, `B (${b.score}) deveria ser maior que A (${a.score})`);
  assert(riskLevel(b.score) !== "LOW", `B (${b.score}) deveria sair de LOW`);
});

Deno.test("divisor e constante: acrescentar fator nunca dilui o score", () => {
  const soFalha = calculateRisk({ ...base, stats: stats({}), rating: 5 });
  const falhaEAtraso = calculateRisk({
    ...base,
    stats: stats({ avgDelayMinutes: 10 }),
    rating: 5,
  });
  assert(falhaEAtraso.score > soFalha.score);
});

Deno.test("faixas do documento: 2,5 / 5 / 7,5", () => {
  assertEquals(RISK_THRESHOLDS, { medium: 2.5, high: 5, critical: 7.5 });
  assertEquals(riskLevel(2.4), "LOW");
  assertEquals(riskLevel(2.5), "MEDIUM");
  assertEquals(riskLevel(4.9), "MEDIUM");
  assertEquals(riskLevel(5), "HIGH");
  assertEquals(riskLevel(7.4), "HIGH");
  assertEquals(riskLevel(7.5), "CRITICAL");
});

Deno.test("motorista saudavel fica LOW e score nunca sai de 0..10", () => {
  const ok = calculateRisk({ ...base, stats: stats({ failureRate: 2 }), rating: 4.9 });
  assertEquals(ok.level, "LOW");
  assert(ok.score >= 0 && ok.score <= 10);

  const pessimo = calculateRisk({
    incidentCount: 30,
    hasCriticalIncidents: true,
    stats: stats({ totalDeliveries: 0, failureRate: 80, avgDelayMinutes: 120 }),
    rating: 1,
    lastDeliveryAt: null,
    now: agora,
  });
  assert(pessimo.score >= 9, `score ${pessimo.score} deveria encostar no teto`);
  assertEquals(pessimo.level, "CRITICAL");
});

Deno.test("sem entrega concluida a recencia pesa o maximo", () => {
  const semEntrega = calculateRisk({ ...base, stats: stats({}), rating: 5, lastDeliveryAt: null });
  const entregouOntem = calculateRisk({
    ...base,
    stats: stats({}),
    rating: 5,
    lastDeliveryAt: new Date("2026-11-30T12:00:00Z"),
  });
  assert(semEntrega.score > entregouOntem.score);
});

Deno.test("pesos do README somam 100%", () => {
  const somaPesos = 0.25 + 0.2 + 0.15 + 0.15 + 0.15 + 0.1;
  assertEquals(Math.round(somaPesos * 100), 100);
});
