import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { indexAlertRules, isAlertEnabled, resolveAlertRule } from "./rule-config.ts";

const linha = (
  alert_type: string,
  channel: string,
  is_enabled: boolean | null,
  config: Record<string, unknown> = {},
) => ({ alert_type, channel, is_enabled, config });

Deno.test("linha do canal de regra define o liga/desliga", () => {
  const regras = indexAlertRules([linha("DRIVER_STOPPED", "in_app", false)]);
  assertEquals(isAlertEnabled(resolveAlertRule(regras, "DRIVER_STOPPED")), false);
});

// Causa raiz da etapa 033: a ultima linha do tipo vencia, com ordem nao garantida.
Deno.test("linha de outro canal NUNCA sobrescreve a regra, em qualquer ordem", () => {
  const regraOff = linha("DRIVER_STOPPED", "in_app", false);
  const emailOn = linha("DRIVER_STOPPED", "email", true);
  for (const ordem of [[regraOff, emailOn], [emailOn, regraOff]]) {
    const regras = indexAlertRules(ordem);
    assertEquals(isAlertEnabled(resolveAlertRule(regras, "DRIVER_STOPPED")), false);
  }
});

Deno.test("varias linhas de envio no mesmo tipo nao criam regra", () => {
  const regras = indexAlertRules([
    linha("LATE_DELIVERY", "email", true),
    linha("LATE_DELIVERY", "whatsapp", true),
    linha("LATE_DELIVERY", "slack", false),
  ]);
  assertEquals(Object.keys(regras), []);
  assertEquals(isAlertEnabled(resolveAlertRule(regras, "LATE_DELIVERY")), true);
});

Deno.test("sem linha de regra o alerta continua ativo (padrao do motor)", () => {
  const regras = indexAlertRules([]);
  const r = resolveAlertRule(regras, "MISSING_POD");
  assertEquals(r, { is_enabled: true, config: {} });
});

Deno.test("config nula vira objeto vazio e nao quebra os limites", () => {
  const regras = indexAlertRules([linha("MISSING_POD", "in_app", true, null as never)]);
  assertEquals(resolveAlertRule(regras, "MISSING_POD").config, {});
});

Deno.test("is_enabled null nao desliga o alerta (so false desliga)", () => {
  const regras = indexAlertRules([linha("ROUTE_DEVIATION", "in_app", null)]);
  assertEquals(isAlertEnabled(resolveAlertRule(regras, "ROUTE_DEVIATION")), true);
});

Deno.test("lista nula devolve mapa vazio", () => {
  assertEquals(indexAlertRules(null), {});
});

Deno.test("limites da regra continuam disponiveis para o motor", () => {
  const regras = indexAlertRules([
    linha("DRIVER_STOPPED", "in_app", true, { warning_minutes: 7, critical_minutes: 12 }),
  ]);
  assertEquals(resolveAlertRule(regras, "DRIVER_STOPPED").config.warning_minutes, 7);
});
