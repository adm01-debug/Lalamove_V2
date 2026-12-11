import { assertEquals, assertRejects } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  processMessageFallback,
  type FallbackPayload,
  type SmsTransport,
} from "./message-fallback.ts";

/**
 * Fake cobrindo so as cadeias que o processador usa:
 * `from().select().eq().maybeSingle()` e `from().insert().select().maybeSingle()`.
 */
function fakeSupabase(opts: {
  parent?: Record<string, unknown> | null;
  child?: Record<string, unknown> | null;
  settings?: Record<string, unknown> | null;
  insertResult?: { data: unknown; error: { code?: string; message: string } | null };
}) {
  const inserts: Array<Record<string, unknown>> = [];
  const rpcCalls: Array<{ name: string; args: Record<string, unknown> }> = [];
  const client = {
    from(table: string) {
      if (table === "messaging_settings") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: () =>
                Promise.resolve({
                  data: opts.settings === undefined
                    ? { id: true, sms_provider: "zenvia", sms_fallback_after_min: 10 }
                    : opts.settings,
                  error: null,
                }),
            }),
          }),
        };
      }
      if (table !== "notification_messages") {
        throw new Error(`tabela inesperada: ${table}`);
      }
      return {
        select: () => ({
          eq: (col: string) => ({
            maybeSingle: () =>
              Promise.resolve({
                data: col === "id"
                  ? (opts.parent === undefined ? null : opts.parent)
                  : (opts.child === undefined ? null : opts.child),
                error: null,
              }),
          }),
        }),
        insert: (row: Record<string, unknown>) => {
          inserts.push(row);
          return {
            select: () => ({
              maybeSingle: () =>
                Promise.resolve(
                  opts.insertResult ?? { data: { id: "fallback-id" }, error: null },
                ),
            }),
          };
        },
      };
    },
    rpc(name: string, args: Record<string, unknown>) {
      rpcCalls.push({ name, args });
      return Promise.resolve({ data: null, error: null });
    },
  };
  return { client, inserts, rpcCalls };
}

const parent = {
  id: "msg-1",
  event: "DRIVER_ON_WAY",
  role: "driver",
  channel: "whatsapp",
  status: "sent",
  recipient_phone: "+5511999999999",
  driver_id: "drv-1",
  order_id: "ord-1",
  sent_at: "2026-12-09T17:00:00.000Z",
  delivered_at: null,
  read_at: null,
};

const payload: FallbackPayload = {
  message_id: "msg-1",
  client_message_id: "uuid-evento",
  text: "*Pedido 123* saiu para entrega",
};

function smsOk(): SmsTransport & { calls: unknown[] } {
  const calls: unknown[] = [];
  return {
    calls,
    send(phone, text, ref) {
      calls.push({ phone, text, ref });
      return Promise.resolve({ success: true, providerId: "prov-1" });
    },
  };
}

const now = new Date("2026-12-09T17:30:00.000Z");

Deno.test("etapa 90: WhatsApp sem entrega depois do prazo vira SMS e grava a linha filha", async () => {
  const sms = smsOk();
  const { client, inserts, rpcCalls } = fakeSupabase({ parent });
  const out = await processMessageFallback(client, payload, { now, sms });

  assertEquals(out.status, "sent");
  assertEquals(sms.calls.length, 1);
  assertEquals((sms.calls[0] as { text: string }).text, "Pedido 123 saiu para entrega");
  assertEquals(inserts.length, 1);
  assertEquals(inserts[0].fallback_of, "msg-1");
  assertEquals(inserts[0].channel, "sms");
  assertEquals(inserts[0].status, "sent");
  assertEquals(rpcCalls[0].name, "record_messaging_usage");
});

Deno.test("etapa 90: se o WhatsApp foi entregue, nao gasta SMS", async () => {
  const sms = smsOk();
  const { client } = fakeSupabase({
    parent: { ...parent, status: "delivered", delivered_at: "2026-12-09T17:05:00.000Z" },
  });
  const out = await processMessageFallback(client, payload, { now, sms });
  assertEquals(out, { status: "skipped", reason: "ja_entregue" });
  assertEquals(sms.calls.length, 0);
});

Deno.test("etapa 90: fallback ja enviado nao repete", async () => {
  const sms = smsOk();
  const { client } = fakeSupabase({ parent, child: { id: "fallback-id", status: "sent" } });
  const out = await processMessageFallback(client, payload, { now, sms });
  assertEquals(out, {
    status: "skipped",
    reason: "fallback_ja_enviado",
    fallback_id: "fallback-id",
  });
  assertEquals(sms.calls.length, 0);
});

Deno.test("etapa 90: antes do prazo configurado nao envia", async () => {
  const sms = smsOk();
  const { client } = fakeSupabase({ parent });
  const out = await processMessageFallback(client, payload, {
    now: new Date("2026-12-09T17:03:00.000Z"),
    sms,
  });
  assertEquals(out, { status: "skipped", reason: "cedo_demais" });
  assertEquals(sms.calls.length, 0);
});

Deno.test("etapa 90: SMS desligado no painel encerra sem erro", async () => {
  const sms = smsOk();
  const { client } = fakeSupabase({
    parent,
    settings: { id: true, sms_provider: "none", sms_fallback_after_min: 10 },
  });
  const out = await processMessageFallback(client, payload, { now, sms });
  assertEquals(out, { status: "skipped", reason: "sms_desligado" });
  assertEquals(sms.calls.length, 0);
});

Deno.test("etapa 90: falha do provedor lanca para o job_queue tentar de novo", async () => {
  const { client, inserts } = fakeSupabase({ parent });
  const sms: SmsTransport = {
    send: () => Promise.resolve({ success: false, error: "timeout" }),
  };
  await assertRejects(
    () => processMessageFallback(client, payload, { now, sms }),
    Error,
    "envio de SMS falhou",
  );
  // Nada gravado: o guard de filho travaria o retry.
  assertEquals(inserts.length, 0);
});

Deno.test("etapa 90: mensagem desconhecida nao quebra o worker", async () => {
  const sms = smsOk();
  const { client } = fakeSupabase({ parent: null });
  const out = await processMessageFallback(client, payload, { now, sms });
  assertEquals(out, { status: "skipped", reason: "mensagem_desconhecida" });
});