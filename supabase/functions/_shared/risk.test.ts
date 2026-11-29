import { assertEquals } from "https://deno.land/std@0.190.0/testing/asserts.ts";
import { RISK_CRITICAL_FROM, RISK_HIGH_FROM, RISK_MEDIUM_FROM, riskLevelFromScore } from "./risk.ts";

// Trava os numeros que a UI tambem usa (src/lib/riskLevel.test.ts).
Deno.test("cortes de risco batem com docs/agentes/regras-dominio.md", () => {
  assertEquals([RISK_MEDIUM_FROM, RISK_HIGH_FROM, RISK_CRITICAL_FROM], [2.5, 5, 7.5]);
});

Deno.test("riskLevelFromScore classifica cada faixa", () => {
  assertEquals(riskLevelFromScore(0), "LOW");
  assertEquals(riskLevelFromScore(2.4), "LOW");
  assertEquals(riskLevelFromScore(2.5), "MEDIUM");
  assertEquals(riskLevelFromScore(5.2), "HIGH");
  assertEquals(riskLevelFromScore(7.4), "HIGH");
  assertEquals(riskLevelFromScore(7.6), "CRITICAL");
  assertEquals(riskLevelFromScore(10), "CRITICAL");
});
