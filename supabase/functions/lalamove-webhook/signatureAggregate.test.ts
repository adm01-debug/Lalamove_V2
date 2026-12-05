import { assertEquals } from "https://deno.land/std@0.190.0/testing/asserts.ts";
import {
  AGGREGATE_WINDOW_MS,
  buildAggregatePayload,
  previousWindowStart,
  windowStart,
} from "./signatureAggregate.ts";

// Etapa 050: recusa anonima deixa de gerar uma linha por request. Estes casos
// cobrem a regra de agregacao sem banco.

const T0 = Date.UTC(2026, 11, 6, 10, 0, 0);

function rejeicao(reason = "Invalid signature", eventType = "SIGNATURE_INVALID") {
  return { eventType, reason, body: '{"x":1}', signature: "abc" };
}

Deno.test("windowStart alinha a janela em multiplos exatos", () => {
  assertEquals(windowStart(T0), new Date(T0).toISOString());
  assertEquals(windowStart(T0 + 59 * 60 * 1000), new Date(T0).toISOString());
  assertEquals(windowStart(T0 + AGGREGATE_WINDOW_MS), new Date(T0 + AGGREGATE_WINDOW_MS).toISOString());
});

Deno.test("previousWindowStart devolve a janela anterior", () => {
  assertEquals(previousWindowStart(T0 + AGGREGATE_WINDOW_MS), new Date(T0).toISOString());
});

Deno.test("primeira recusa da janela cria a linha com count 1", () => {
  const row = buildAggregatePayload(null, rejeicao());

  assertEquals(row.event_type, "SIGNATURE_INVALID");
  assertEquals(row.processed, true);
  assertEquals(row.raw_payload.count, 1);
  assertEquals(row.raw_payload.aggregated, true);
  assertEquals(row.raw_payload.reasons, ["Invalid signature"]);
  assertEquals((row.raw_payload.samples as unknown[]).length, 1);
});

Deno.test("recusa seguinte incrementa a contagem da MESMA linha", () => {
  const first = buildAggregatePayload(null, rejeicao());
  const second = buildAggregatePayload(first, rejeicao());

  assertEquals(second.raw_payload.count, 2);
  // Repetir o mesmo motivo nao duplica a lista.
  assertEquals(second.raw_payload.reasons, ["Invalid signature"]);
  // Amostras continuam sendo coletadas ate o teto.
  assertEquals((second.raw_payload.samples as unknown[]).length, 2);
  assertEquals(second.error_message, "2 recusa(s) nesta janela · ultimo motivo: Invalid signature");
});

Deno.test("motivos distintos acumulam ate o teto de 10", () => {
  let row = buildAggregatePayload(null, rejeicao("motivo-0"));
  for (let i = 1; i < 25; i++) row = buildAggregatePayload(row, rejeicao(`motivo-${i}`));

  assertEquals(row.raw_payload.count, 25);
  assertEquals((row.raw_payload.reasons as string[]).length, 10);
  assertEquals((row.raw_payload.reasons as string[])[9], "motivo-9");
});

Deno.test("amostras param em 3 e o corpo e truncado", () => {
  let row = buildAggregatePayload(null, rejeicao());
  for (let i = 1; i < 10; i++) row = buildAggregatePayload(row, rejeicao());

  const samples = row.raw_payload.samples as { body: string }[];
  assertEquals(samples.length, 3);
});

Deno.test("corpo gigante nao infla a linha: corta em 300 caracteres", () => {
  const row = buildAggregatePayload(null, {
    eventType: "SIGNATURE_MISSING",
    reason: "Missing signature",
    body: "A".repeat(5000),
    signature: null,
  });

  const samples = row.raw_payload.samples as { body: string }[];
  assertEquals(samples[0].body.length, 300);
});

Deno.test("probe sem assinatura continua com event_type SIGNATURE_MISSING", () => {
  const row = buildAggregatePayload(null, rejeicao("Missing signature", "SIGNATURE_MISSING"));
  assertEquals(row.event_type, "SIGNATURE_MISSING");
});