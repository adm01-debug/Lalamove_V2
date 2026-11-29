import { assertEquals } from "https://deno.land/std@0.190.0/testing/asserts.ts";
import { applyRuleBonus } from "./score.ts";

Deno.test("regra de risco soma o valor configurado integralmente", () => {
  // Base 4.0 + regra de +4 pontos: antes o resultado era 6.0 (bônus pela metade)
  // e a justificativa gravada dizia "+4 pontos".
  assertEquals(applyRuleBonus(4.0, 4), 8);
  assertEquals(applyRuleBonus(3.5, 2.5), 6);
});

Deno.test("soma de varias regras acumula o valor cheio", () => {
  assertEquals(applyRuleBonus(2.5, 2 + 2.5 + 1.5), 8.5);
});

Deno.test("score continua limitado a 10 e arredondado a uma casa", () => {
  assertEquals(applyRuleBonus(9, 6), 10);
  assertEquals(applyRuleBonus(3.33, 1.7), 5);
});

Deno.test("sem regra ativa o score base nao muda", () => {
  assertEquals(applyRuleBonus(4.7, 0), 4.7);
});
