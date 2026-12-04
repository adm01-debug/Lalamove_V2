import { assertEquals } from "jsr:@std/assert@1";
import { resolveStalledThresholds } from "./index.ts";

Deno.test("sem nada configurado usa os padroes de fabrica", () => {
  assertEquals(resolveStalledThresholds(null, null), {
    warningThreshold: 5,
    criticalThreshold: 10,
  });
});

Deno.test("os minutos configurados na tela valem quando o pedido nao tem ajuste", () => {
  assertEquals(resolveStalledThresholds(null, { warning_minutes: 8, critical_minutes: 20 }), {
    warningThreshold: 8,
    criticalThreshold: 20,
  });
});

Deno.test("o ajuste do pedido vence a configuracao da tela", () => {
  const r = resolveStalledThresholds(3, { warning_minutes: 8, critical_minutes: 20 });
  assertEquals(r.warningThreshold, 3);
  assertEquals(r.criticalThreshold, 20);
});

Deno.test("critico configurado abaixo do aviso e respeitado (o dono mandou)", () => {
  assertEquals(resolveStalledThresholds(null, { warning_minutes: 10, critical_minutes: 12 }), {
    warningThreshold: 10,
    criticalThreshold: 12,
  });
});

Deno.test("sem critico configurado o critico e o dobro do aviso, no minimo 10", () => {
  assertEquals(resolveStalledThresholds(null, { warning_minutes: 2 }).criticalThreshold, 10);
  assertEquals(resolveStalledThresholds(null, { warning_minutes: 15 }).criticalThreshold, 30);
});
