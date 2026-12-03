import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { ALERT_RULE_CHANNEL, pickAlertRuleRows } from "./alert-rule.ts";

const row = (alert_type: string, channel: string, is_enabled: boolean) => ({
  alert_type,
  channel,
  is_enabled,
});

Deno.test("uma linha por tipo", () => {
  const out = pickAlertRuleRows([
    row("DRIVER_STOPPED", "email", true),
    row("DRIVER_STOPPED", "whatsapp", true),
    row("LATE_DELIVERY", "whatsapp", true),
  ]);
  assertEquals(Object.keys(out).sort(), ["DRIVER_STOPPED", "LATE_DELIVERY"]);
});

Deno.test("a linha do canal da regra vence, em qualquer ordem", () => {
  assertEquals(
    pickAlertRuleRows([
      row("X", "email", true),
      row("X", ALERT_RULE_CHANNEL, false),
    ]).X.is_enabled,
    false,
  );
  assertEquals(
    pickAlertRuleRows([
      row("X", ALERT_RULE_CHANNEL, false),
      row("X", "email", true),
    ]).X.is_enabled,
    false,
  );
});

Deno.test("sem a linha da regra, a primeira em ordem de canal representa o tipo", () => {
  assertEquals(
    pickAlertRuleRows([
      row("X", "email", true),
      row("X", "whatsapp", false),
    ]).X.channel,
    "email",
  );
});
