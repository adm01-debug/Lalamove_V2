import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  MAX_FALLBACK_AFTER_MIN,
  buildFallbackJob,
  shouldScheduleFallback,
  smsFallbackText,
} from "./fallback.ts";

const sentNow = new Date("2026-12-09T18:00:00.000Z");

Deno.test("etapa 90: agenda fallback quando o WhatsApp saiu e o SMS esta configurado", () => {
  assertEquals(
    shouldScheduleFallback({
      sentChannel: "whatsapp",
      smsProvider: "zenvia",
      fallbackAfterMin: 10,
      ledgerId: "abc",
      text: "pedido saiu para entrega",
    }),
    true,
  );
});

Deno.test("etapa 90: nao agenda quando o SMS esta desligado", () => {
  // Producao hoje: sms_provider = none. O job nasceria condenado.
  assertEquals(
    shouldScheduleFallback({
      sentChannel: "whatsapp",
      smsProvider: "none",
      fallbackAfterMin: 10,
      ledgerId: "abc",
      text: "oi",
    }),
    false,
  );
});

Deno.test("etapa 90: nao agenda para SMS direto, sem ledger, sem texto ou com prazo invalido", () => {
  const base = {
    sentChannel: "whatsapp" as const,
    smsProvider: "comtele",
    fallbackAfterMin: 10,
    ledgerId: "abc",
    text: "oi",
  };
  assertEquals(shouldScheduleFallback({ ...base, sentChannel: "sms" }), false);
  assertEquals(shouldScheduleFallback({ ...base, ledgerId: null }), false);
  assertEquals(shouldScheduleFallback({ ...base, text: "   " }), false);
  assertEquals(shouldScheduleFallback({ ...base, fallbackAfterMin: 0 }), false);
  assertEquals(
    shouldScheduleFallback({ ...base, fallbackAfterMin: MAX_FALLBACK_AFTER_MIN + 1 }),
    false,
  );
});

Deno.test("etapa 90: job leva o prazo, o texto sem marcação e dedup por mensagem", () => {
  const job = buildFallbackJob({
    ledgerId: "11111111-1111-1111-1111-111111111111",
    clientMessageId: "uuid-do-evento",
    orderId: "22222222-2222-2222-2222-222222222222",
    driverId: "33333333-3333-3333-3333-333333333333",
    event: "DRIVER_ON_WAY",
    role: "driver",
    text: "*Pedido 123* saiu para entrega",
    fallbackAfterMin: 10,
    now: sentNow,
  });
  assertEquals(job.type, "message_fallback");
  assertEquals(job.next_retry_at, "2026-12-09T18:10:00.000Z");
  assertEquals(job.dedup_key, "message_fallback:11111111-1111-1111-1111-111111111111");
  assertEquals(job.payload.message_id, "11111111-1111-1111-1111-111111111111");
  assertEquals(job.payload.text, "Pedido 123 saiu para entrega");
});

Deno.test("etapa 90: limpa marcação do WhatsApp sem estragar link com underline", () => {
  assertEquals(smsFallbackText("*a* ~b~ _c_"), "a b c");
  assertEquals(
    smsFallbackText("acompanhe em https://lalamo.ve/track_a_b_c agora"),
    "acompanhe em https://lalamo.ve/track_a_b_c agora",
  );
  assertEquals(smsFallbackText("```codigo``` ok"), "codigo ok");
});