/**
 * Etapa 132 - mensagem manual do operador ao motorista.
 *
 * O ponto sensivel nao e "mandar texto": e nao mandar quando nao deve (modo
 * sombra, opt-out, sem provedor) e provar no ledger que mandou ou por que nao
 * mandou. Estes testes usam o mesmo cliente fake dos testes do motor.
 */

import { assertEquals } from "https://deno.land/std@0.190.0/testing/asserts.ts";
import { sendManualDriverMessage, type ManualMessageSenders } from "./manual.ts";

// deno-lint-ignore no-explicit-any
type Row = Record<string, any>;

interface FakeOptions {
  driver?: Row | null;
  settings?: Row;
  optedOut?: boolean;
}

function fakeClient(opts: FakeOptions = {}) {
  const driver = opts.driver === undefined
    ? { id: "d1", phone: "5511988887777", preferred_channel: "auto" }
    : opts.driver;
  const settings = opts.settings ?? {
    id: true,
    whatsapp_provider: "zapp",
    sms_provider: "comtele",
    sms_fallback_after_min: 10,
    monthly_budget_cents: 0,
    quiet_hours_by_role: null,
    pilot_mode: true,
    shadow_mode: false,
  };
  const inserted: Row[] = [];
  const updates: Row[] = [];
  const rpcs: { name: string; args: Row }[] = [];
  let proximoId = 1;

  function builder(table: string) {
    const state: { eqs: Row; payload?: Row } = { eqs: {} };
    const api = {
      select: () => api,
      eq: (col: string, value: unknown) => {
        state.eqs[col] = value;
        return api;
      },
      maybeSingle: async () => {
        if (table === "drivers") return { data: typeof driver === "string" ? null : driver, error: null };
        if (table === "messaging_settings") return { data: settings, error: null };
        if (table === "notification_messages") {
          return { data: { id: `ledger-${proximoId}` }, error: null };
        }
        return { data: null, error: null };
      },
      insert: (payload: Row) => {
        state.payload = payload;
        inserted.push({ table, ...payload });
        return api;
      },
      update: (payload: Row) => {
        state.payload = payload;
        return api;
      },
      // deno-lint-ignore no-explicit-any
      then: (resolve: any) => {
        if (state.payload) updates.push({ table, ...state.payload, eqs: state.eqs });
        return resolve({ data: null, error: null });
      },
    };
    return api;
  }

  const client = {
    from(table: string) {
      return builder(table);
    },
    rpc(name: string, args?: Row) {
      rpcs.push({ name, args: args ?? {} });
      if (name === "is_phone_opted_out") {
        proximoId += 1;
        return Promise.resolve({ data: opts.optedOut === true, error: null });
      }
      proximoId += 1;
      return Promise.resolve({ data: null, error: null });
    },
  };
  return { client, inserted, updates, rpcs };
}

const SENDERS_OK: ManualMessageSenders = {
  whatsapp: () => Promise.resolve({ success: true, providerMessageId: "wamid-1" }),
  sms: () => Promise.resolve({ success: true, providerId: "sms-1" }),
};

const PEDIDO = { orderId: "00000000-0000-4000-8000-000000000001", driverId: "d1", operatorId: "op-9" };

Deno.test("etapa 132: modo sombra nao envia e registra o bloqueio", async () => {
  const { client, inserted } = fakeClient({
    settings: { id: true, whatsapp_provider: "zapp", sms_provider: "comtele", shadow_mode: true },
  });
  let chamou = 0;
  const senders: ManualMessageSenders = {
    whatsapp: () => { chamou += 1; return Promise.resolve({ success: true }); },
  };

  const resultado = await sendManualDriverMessage(client, { ...PEDIDO, text: "Boa tarde" }, { senders });

  assertEquals(resultado.outcome, "blocked");
  assertEquals(resultado.reason, "modo_sombra");
  assertEquals(chamou, 0);
  assertEquals(inserted[0].status, "suppressed");
  assertEquals(inserted[0].event, "MANUAL");
});

Deno.test("etapa 132: opt-out bloqueia e fica visivel no ledger", async () => {
  const { client, inserted } = fakeClient({ optedOut: true });
  let chamou = 0;
  const senders: ManualMessageSenders = {
    whatsapp: () => { chamou += 1; return Promise.resolve({ success: true }); },
  };

  const resultado = await sendManualDriverMessage(client, { ...PEDIDO, text: "Oi" }, { senders });

  assertEquals(resultado.outcome, "blocked");
  assertEquals(resultado.reason, "opt_out");
  assertEquals(chamou, 0);
  assertEquals(inserted[0].metadata.reason, "opt_out");
});

Deno.test("etapa 132: preferencia por SMS ignora WhatsApp ligado", async () => {
  const { client, inserted, updates, rpcs } = fakeClient({
    driver: { id: "d1", phone: "5511988887777", preferred_channel: "sms" },
  });
  let canalUsado = "";

  const resultado = await sendManualDriverMessage(client, { ...PEDIDO, text: "Cheguei no local" }, {
    senders: {
      whatsapp: () => { canalUsado = "whatsapp"; return Promise.resolve({ success: true }); },
      sms: () => { canalUsado = "sms"; return Promise.resolve({ success: true, providerId: "sms-1" }); },
    },
  });

  assertEquals(canalUsado, "sms");
  assertEquals(resultado.outcome, "sent");
  assertEquals(resultado.channel, "sms");
  assertEquals(inserted[0].status, "queued");
  assertEquals(inserted[0].channel, "sms");
  assertEquals(updates.at(-1)?.status, "sent");
  assertEquals(rpcs.some((r) => r.name === "record_messaging_usage"), true);
});

Deno.test("etapa 132: falha do provedor vira failed com codigo", async () => {
  const { client, updates } = fakeClient();
  const resultado = await sendManualDriverMessage(client, { ...PEDIDO, text: "Teste" }, {
    senders: {
      whatsapp: () => Promise.resolve({ success: false, error: "sem conexao", errorCode: "instance_unavailable" }),
    },
  });

  assertEquals(resultado.outcome, "failed");
  assertEquals(resultado.reason, "instance_unavailable");
  const final = updates.at(-1) as Row;
  assertEquals(final.status, "failed");
  assertEquals(final.error_code, "instance_unavailable");
});

Deno.test("etapa 132: motorista desconhecido nao grava nada", async () => {
  const { client, inserted, updates } = fakeClient({ driver: null });
  const resultado = await sendManualDriverMessage(client, {
    ...PEDIDO,
    text: "Oi",
  }, { senders: SENDERS_OK });

  assertEquals(resultado.outcome, "blocked");
  assertEquals(resultado.reason, "motorista_desconhecido");
  assertEquals(inserted.length, 0);
  assertEquals(updates.length, 0);
});
