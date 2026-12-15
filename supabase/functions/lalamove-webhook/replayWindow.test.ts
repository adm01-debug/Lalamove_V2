/**
 * AI-B20: janela anti-replay de 24 h do webhook da Lalamove.
 *
 * A janela de 5 min recusava a retentativa legitima da propria Lalamove (que
 * retenta em minutos) e, apos 10 falhas, a assinatura e desativada. Agora a
 * idade sozinha nao decide: ate 24 h a identidade do evento (`eventId`, coberto
 * pela assinatura v3) e quem manda; acima disso, 409.
 */
import { assertEquals } from "https://deno.land/std@0.190.0/testing/asserts.ts";
import {
  WEBHOOK_MAX_AGE_MS,
  WEBHOOK_FUTURE_TOLERANCE_MS,
  validateTimestampFreshness,
  eventIdentity,
  isLegacyRetry,
  decideDelivery,
  dedupeKey,
} from "./index.ts";

Deno.test("[AI-B20] a janela e de 24 h, nao de 5 min", () => {
  assertEquals(WEBHOOK_MAX_AGE_MS, 24 * 60 * 60 * 1000);
});

Deno.test("[AI-B20] relogio adiantado tolera 5 min e recusa alem disso", () => {
  assertEquals(WEBHOOK_FUTURE_TOLERANCE_MS, 5 * 60 * 1000);
  const em4min = new Date(Date.now() + 4 * 60 * 1000).toISOString();
  assertEquals(validateTimestampFreshness(em4min).valid, true);
  const em10min = new Date(Date.now() + 10 * 60 * 1000).toISOString();
  assertEquals(validateTimestampFreshness(em10min).valid, false);
});

Deno.test("[AI-B20] retentativa de 2 h continua aceita", () => {
  const duasHorasAtras = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();
  assertEquals(validateTimestampFreshness(duasHorasAtras).valid, true);
});

Deno.test("[AI-B20] a fronteira de 24 h e respeitada nos dois lados", () => {
  const dentro = new Date(Date.now() - WEBHOOK_MAX_AGE_MS + 60_000).toISOString();
  assertEquals(validateTimestampFreshness(dentro).valid, true);
  const fora = new Date(Date.now() - WEBHOOK_MAX_AGE_MS - 60_000).toISOString();
  assertEquals(validateTimestampFreshness(fora).valid, false);
});

Deno.test("[AI-B20] eventId vem do topo do corpo assinado", () => {
  assertEquals(eventIdentity({ eventId: "EV-1" }, {}), "EV-1");
});

Deno.test("[AI-B20] eventId do payload normalizado serve como reserva", () => {
  assertEquals(eventIdentity(null, { eventId: "EV-2" }), "EV-2");
  assertEquals(eventIdentity({}, { eventId: "EV-3" }), "EV-3");
});

Deno.test("[AI-B20] sem eventId utilizavel a identidade e nula (dedupe cai no hash)", () => {
  assertEquals(eventIdentity(null, {}), null);
  assertEquals(eventIdentity({}, {}), null);
  assertEquals(eventIdentity({ eventId: 42 }, {}), null);
  assertEquals(eventIdentity({ eventId: "   " }, {}), null);
});

Deno.test("[AI-B20] evento que caiu no meio do processamento e retentativa, nao replay", () => {
  assertEquals(isLegacyRetry({ processed: false, error_message: null }), true);
  assertEquals(isLegacyRetry({ processed: false }), true);
});

Deno.test("[AI-B20] evento ja processado ou com erro registrado nao e reprocessado", () => {
  assertEquals(isLegacyRetry({ processed: true, error_message: null }), false);
  assertEquals(isLegacyRetry({ processed: false, error_message: "boom" }), false);
  assertEquals(isLegacyRetry(null), false);
});

Deno.test("[AI-B20] a retentativa com o mesmo eventId cai na mesma chave mesmo com timestamp novo", async () => {
  const a = await dedupeKey("EV-9", JSON.stringify({ eventId: "EV-9", timestamp: 1 }));
  const b = await dedupeKey("EV-9", JSON.stringify({ eventId: "EV-9", timestamp: 2 }));
  assertEquals(a, b, "a Lalamove reenvia o evento com timestamp novo; o hash do corpo mudaria a chave");
});

Deno.test("[AI-B20] eventId diferentes nao colidem", async () => {
  const a = await dedupeKey("EV-A", "{}");
  const b = await dedupeKey("EV-B", "{}");
  assertEquals(a === b, false);
});

Deno.test("[AI-B20] sem eventId a chave continua sendo o hash do corpo, separada do namespace event:", async () => {
  const corpo = JSON.stringify({ orderId: "o1" });
  const porId = await dedupeKey("EV-9", corpo);
  const porHash = await dedupeKey(null, corpo);
  assertEquals(porHash.length, 64);
  assertEquals(porHash.startsWith("event:"), false);
  assertEquals(porId === porHash, false);
});

Deno.test("[QA-186] a mesma entrega duas vezes tem um efeito: a segunda e duplicate", () => {
  const primeira = decideDelivery(null);
  assertEquals(primeira, "new");
  const gravada = { processed: true, error_message: null };
  assertEquals(decideDelivery(gravada), "duplicate");
});

Deno.test("[QA-186] linha gravada sem concluir e reprocessada, nao descartada como replay", () => {
  assertEquals(decideDelivery({ processed: false, error_message: null }), "legacy-retry");
  assertEquals(decideDelivery({ processed: false }), "legacy-retry");
});

Deno.test("[QA-186] erro registrado na linha nao vira reprocessamento silencioso", () => {
  assertEquals(decideDelivery({ processed: false, error_message: "boom" }), "duplicate");
  assertEquals(decideDelivery({ processed: true, error_message: null }), "duplicate");
});
