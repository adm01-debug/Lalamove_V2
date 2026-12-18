import { assertEquals, assert } from "https://deno.land/std@0.224.0/assert/mod.ts";
import type { LedgerClient, LedgerQuery, QueryResult } from "./ledger.ts";
import { executeInboundPlan, type InboundRow } from "./inbound-exec.ts";
import { planInboundAction } from "../_shared/messaging/inbound-actions.ts";
import { classifyReply } from "../_shared/messaging/inbound-event.ts";

interface Write {
  table: string;
  op: "insert" | "update" | "upsert";
  values: Record<string, unknown>;
}

/** Fake so do que o executor usa; `selects` responde o maybeSingle por tabela. */
function fakeClient(options: {
  selects?: Record<string, Record<string, unknown> | Record<string, unknown>[] | null>;
  errors?: Record<string, QueryResult["error"]>;
}) {
  const writes: Write[] = [];
  // `selects` tambem responde o `await` direto da query (usado pela checagem de
  // alerta ja aberto, que filtra por metadata em vez de por coluna).
  const builder = (table: string): LedgerQuery => {
    const self: LedgerQuery = {
      select: () => self,
      insert: (values) => {
        writes.push({ table, op: "insert", values });
        return self;
      },
      upsert: (values) => {
        writes.push({ table, op: "upsert", values });
        return self;
      },
      update: (values) => {
        writes.push({ table, op: "update", values });
        return self;
      },
      eq: () => self,
      is: () => self,
      order: () => self,
      limit: () => self,
      maybeSingle: async () => ({
        data: options.selects?.[table] ?? null,
        error: options.errors?.[table] ?? null,
      }),
      single: async () => ({ data: { id: `${table}-1` }, error: options.errors?.[table] ?? null }),
      then: (resolve) =>
        Promise.resolve({
          data: options.selects?.[table] ?? null,
          error: options.errors?.[table] ?? null,
        }).then(resolve),
    };
    return self;
  };
  const client = { from: (table: string) => builder(table) } as unknown as LedgerClient;
  return { client, writes };
}

const ROW: InboundRow = {
  orderId: "ord-1",
  driverId: "drv-1",
  stopId: null,
  phone: "5541988887777",
  messageId: "msg-in-1",
  text: "1",
  mediaUrl: null,
  position: { lat: -30.1, lng: -51.2 },
};

function planFor(event: string, text: string, row: InboundRow = ROW) {
  return planInboundAction(classifyReply(event, text), {
    orderId: row.orderId,
    driverId: row.driverId,
    hasDriverPosition: !!row.position,
    stopId: row.stopId,
    mediaUrl: row.mediaUrl,
    event,
  });
}

Deno.test("etapa 114: coleta carimba o pedido e grava evento de rastreio", async () => {
  const { client, writes } = fakeClient({ selects: { lalamove_orders: { metadata: {} } } });
  const result = await executeInboundPlan(client, planFor("DRIVER_ARRIVED_PICKUP", "1"), ROW);
  assert(result.applied.includes("order_metadata:driver_pickup_confirmed_at"));
  assert(result.applied.includes("tracking_event:COLLECTED"));
  const patch = writes.find((w) => w.table === "lalamove_orders" && w.op === "update");
  assertEquals(typeof (patch?.values.metadata as Record<string, unknown>).driver_pickup_confirmed_at, "string");
  const track = writes.find((w) => w.table === "tracking_events");
  assertEquals(track?.values.event_type, "COLLECTED");
  assertEquals(track?.values.latitude, -30.1);
});

Deno.test("etapa 114: carimbo nao sobrescreve o que ja aconteceu", async () => {
  const { client, writes } = fakeClient({
    selects: { lalamove_orders: { metadata: { driver_pickup_confirmed_at: "2026-01-01T00:00:00Z" } } },
  });
  const result = await executeInboundPlan(client, planFor("DRIVER_ARRIVED_PICKUP", "1"), ROW);
  assert(result.applied.includes("order_metadata:driver_pickup_confirmed_at:ja_carimbado"));
  assertEquals(writes.filter((w) => w.table === "lalamove_orders").length, 0);
});

Deno.test("etapa 114: problema vira incidente do motorista", async () => {
  const { client, writes } = fakeClient({});
  const row = { ...ROW, text: "2 bati o pneu na saida" };
  const result = await executeInboundPlan(
    client,
    planFor("DRIVER_ARRIVED_PICKUP", row.text),
    row,
  );
  assert(result.applied.some((a) => a.startsWith("incident:DAMAGE")));
  const incident = writes.find((w) => w.table === "driver_incidents");
  assertEquals(incident?.values.driver_id, "drv-1");
  assertEquals(incident?.values.severity, "HIGH");
  assertEquals(incident?.values.reported_by, "whatsapp");
  // Problema ja aparece na tela de incidentes: nao duplica alerta.
  assertEquals(writes.filter((w) => w.table === "alerts").length, 0);
});

Deno.test("etapa 110: resposta do M10 grava o motivo no pedido", async () => {
  const { client, writes } = fakeClient({ selects: { lalamove_orders: { metadata: {} } } });
  const row = { ...ROW, text: "2 problema no veiculo" };
  const result = await executeInboundPlan(
    client,
    planFor("ETA_DELAY", row.text),
    row,
  );
  assert(result.applied.includes("incident:DAMAGE:com_motivo"));
  const patch = writes.find((w) => w.table === "lalamove_orders" && w.op === "update");
  const metadata = patch?.values.metadata as Record<string, unknown>;
  assertEquals(typeof metadata.driver_problem_note, "string");
  assert(String(metadata.driver_problem_note).includes("problema no veiculo"));
});

Deno.test("etapa 110: motivo do motorista nao sobrescreve o que ja foi registrado", async () => {
  const { client, writes } = fakeClient({
    selects: { lalamove_orders: { metadata: { driver_problem_note: "transito na BR-116" } } },
  });
  const row = { ...ROW, text: "2 furou o pneu" };
  const result = await executeInboundPlan(client, planFor("ETA_DELAY", row.text), row);
  // O carimbo e "primeira vez": a explicacao original continua valendo.
  assert(result.applied.includes("incident:DAMAGE:motivo_preservado"));
  const patch = writes.find((w) => w.table === "lalamove_orders" && w.op === "update");
  assertEquals(patch, undefined);
});

Deno.test("etapa 110: opcao 3 do M10 (endereco) vira OTHER com motivo", async () => {
  const { client, writes } = fakeClient({ selects: { lalamove_orders: { metadata: {} } } });
  const row = { ...ROW, text: "3" };
  const result = await executeInboundPlan(client, planFor("ETA_DELAY", row.text), row);
  assert(result.applied.includes("incident:OTHER:com_motivo"));
  const patch = writes.find((w) => w.table === "lalamove_orders" && w.op === "update");
  const metadata = patch?.values.metadata as Record<string, unknown>;
  assert(String(metadata.driver_problem_note).includes("problema no endereco"));
});

Deno.test("etapa 110: desvio responde 1 e grava o motivo do transito", async () => {
  const { client, writes } = fakeClient({ selects: { lalamove_orders: { metadata: {} } } });
  const row = { ...ROW, text: "1" };
  const result = await executeInboundPlan(client, planFor("ROUTE_DEVIATION", "1"), row);
  // Opcao 1 nao e incidente: e o motivo declarado ("transito") no pedido.
  assert(result.applied.includes("order_note:driver_problem_note"));
  const patch = writes.find((w) => w.table === "lalamove_orders" && w.op === "update");
  const metadata = patch?.values.metadata as Record<string, unknown>;
  assertEquals(metadata.driver_problem_note, "transito");
});

Deno.test("etapa 114: sem posicao conhecida nao inventa evento de rastreio", async () => {
  const { client, writes } = fakeClient({ selects: { lalamove_orders: { metadata: {} } } });
  const row = { ...ROW, position: null };
  const plan = planFor("DRIVER_ARRIVED_PICKUP", "1", row);
  const result = await executeInboundPlan(client, plan, row);
  assert(plan.skipped.some((s) => s.reason === "sem_posicao"));
  assertEquals(writes.filter((w) => w.table === "tracking_events").length, 0);
  // O carimbo do pedido continua valendo: so o rastreio depende da posicao.
  assert(result.applied.includes("order_metadata:driver_pickup_confirmed_at"));
});

Deno.test("etapa 114: SAIR grava opt-out e tolera telefone ja cadastrado", async () => {
  const { client, writes } = fakeClient({
    errors: { notification_optouts: { message: "duplicate key value", code: "23505" } },
  });
  const result = await executeInboundPlan(client, planFor("DRIVER_ARRIVED_PICKUP", "sair"), ROW);
  assert(result.applied.includes("optout:ja_estava"));
  const optout = writes.find((w) => w.table === "notification_optouts");
  assertEquals(optout?.values.phone, "5541988887777");
});

Deno.test("etapa 117: opt-out abre alerta DRIVER_OPT_OUT para a operacao", async () => {
  const { client, writes } = fakeClient({});
  const result = await executeInboundPlan(client, planFor("DRIVER_ARRIVED_PICKUP", "sair"), ROW);
  assert(result.applied.includes("optout"));
  const alerta = writes.find((w) => w.table === "alerts");
  assertEquals(alerta?.values.type, "DRIVER_OPT_OUT");
  assertEquals(alerta?.values.driver_id, ROW.driverId);
  assertEquals(
    (alerta?.values.metadata as { reason?: string } | undefined)?.reason,
    "optout",
  );
});

Deno.test("etapa 117: falha ao abrir o alerta nao desfaz o opt-out", async () => {
  const { client, writes } = fakeClient({ errors: { alerts: { message: "rls", code: "42501" } } });
  const result = await executeInboundPlan(client, planFor("DRIVER_ARRIVED_PICKUP", "sair"), ROW);
  assertEquals(result.failed.length, 0);
  assert(result.applied.includes("optout"));
  assert(writes.some((w) => w.table === "notification_optouts"));
});

Deno.test("etapa 114: recusa abre alerta para a operacao", async () => {
  const { client, writes } = fakeClient({ selects: { lalamove_orders: { metadata: {} } } });
  const result = await executeInboundPlan(
    client,
    planFor("DRIVER_ARRIVED_PICKUP", "nao vou conseguir"),
    { ...ROW, text: "nao vou conseguir" },
  );
  // "nao vou conseguir" e problema, nao recusa: o incidente e o registro certo.
  assert(result.applied.some((a) => a.startsWith("incident:")));
});

Deno.test("etapa 114: recusa pura vira alerta DRIVER_NO_CONFIRMATION", async () => {
  const { client, writes } = fakeClient({ selects: { lalamove_orders: { metadata: {} } } });
  const result = await executeInboundPlan(
    client,
    planFor("DRIVER_CONFIRMATION_DUE", "nao"),
    { ...ROW, text: "nao" },
  );
  // "nao" casa recusa (decline) — alerta interno, sem incidente.
  assert(result.applied.includes("alert:DRIVER_NO_CONFIRMATION"));
  assertEquals(writes.filter((w) => w.table === "driver_incidents").length, 0);
});

Deno.test("etapa 114: foto sem parada fica no inbox, nao inventa comprovante", async () => {
  const { client, writes } = fakeClient({});
  const row = { ...ROW, text: "", mediaUrl: "https://cdn/zapp/comprovante.jpg" };
  const plan = planInboundAction(classifyReply("MISSING_POD", ""), {
    orderId: row.orderId,
    driverId: row.driverId,
    hasDriverPosition: true,
    stopId: null,
    mediaUrl: row.mediaUrl,
  });
  const result = await executeInboundPlan(client, plan, row);
  assert(result.skipped.some((s) => s.reason === "badge_no_inbox"));
  assertEquals(writes.filter((w) => w.op === "insert").length, 0);
});

Deno.test("etapa 115: texto livre do motorista abre alerta aguardando operador", async () => {
  const { client, writes } = fakeClient({});
  const row = { ...ROW, text: "Preciso falar com alguem sobre a coleta" };
  const plan = planInboundAction(classifyReply("DRIVER_ASSIGNED", row.text), {
    orderId: row.orderId,
    driverId: row.driverId,
    hasDriverPosition: true,
    stopId: null,
    mediaUrl: null,
  });
  const result = await executeInboundPlan(client, plan, row);
  assert(result.applied.includes("alert:OPERATOR_ATTENTION"));
  const alerta = writes.find((w) => w.table === "alerts" && w.op === "insert");
  assertEquals(alerta?.values.type, "OPERATOR_ATTENTION");
  assertEquals(alerta?.values.message, row.text);
  assertEquals(alerta?.values.order_id, row.orderId);
});

Deno.test("etapa 109: foto do comprovante encerra o lembrete de POD", async () => {
  const { client, writes } = fakeClient({});
  const row = { ...ROW, text: "", mediaUrl: "https://cdn/zapp/comprovante.jpg" };
  const plan = planInboundAction(classifyReply("ORDER_COMPLETED", ""), {
    orderId: row.orderId,
    driverId: row.driverId,
    hasDriverPosition: true,
    stopId: "stop-1",
    mediaUrl: row.mediaUrl,
  });
  await executeInboundPlan(client, plan, row);
  const dismiss = writes.find(
    (w) => w.table === "alerts" && w.op === "update" && w.values.is_dismissed === true,
  );
  assert(dismiss, "foto do comprovante devia dispensar o alerta MISSING_POD");
});

Deno.test("etapa 114: ultima resposta do motorista e carimbada", async () => {
  const { client, writes } = fakeClient({ selects: { lalamove_orders: { metadata: {} } } });
  await executeInboundPlan(client, planFor("ORDER_SCHEDULED_REMINDER", "1"), ROW);
  const driver = writes.find((w) => w.table === "drivers" && w.op === "update");
  assertEquals(typeof driver?.values.last_reply_at, "string");
});
Deno.test("etapa 92: opt-out abre alerta mascarado para a operacao", async () => {
  const { client, writes } = fakeClient({});
  const result = await executeInboundPlan(client, planFor("DRIVER_ARRIVED_PICKUP", "sair"), ROW);
  assert(result.applied.includes("optout"));
  const alert = writes.find((w) => w.table === "alerts");
  assertEquals(alert?.values.type, "DRIVER_OPT_OUT");
  assertEquals(alert?.values.severity, "WARNING");
  assertEquals(alert?.values.driver_id, "drv-1");
  assertEquals(alert?.values.order_id, "ord-1");
  // O alerta e da operacao, nao um log de telefone: o numero sai mascarado.
  const message = String(alert?.values.message);
  assert(message.includes("9****-7777"));
  assert(!message.includes("5541988887777"));
  assertEquals((alert?.values.metadata as { phone?: string })?.phone, "5541988887777");
});

Deno.test("etapa 117: opt-out repetido do mesmo numero nao duplica o alerta", async () => {
  const { client, writes } = fakeClient({
    selects: {
      alerts: [{
        id: "alerta-1",
        is_dismissed: false,
        metadata: { phone: "5541988887777" },
      }],
    },
  });
  const result = await executeInboundPlan(client, planFor("DRIVER_ARRIVED_PICKUP", "sair"), ROW);
  assert(result.applied.includes("optout"));
  assertEquals(writes.filter((w) => w.table === "alerts").length, 0);
});

Deno.test("etapa 117: alerta arquivado nao impede um novo pedido de saida", async () => {
  const { client, writes } = fakeClient({
    selects: {
      alerts: [{ id: "alerta-1", is_dismissed: true, metadata: { phone: "5541988887777" } }],
    },
  });
  await executeInboundPlan(client, planFor("DRIVER_ARRIVED_PICKUP", "sair"), ROW);
  assertEquals(writes.filter((w) => w.table === "alerts").length, 1);
});

Deno.test("item 36: foto na coleta grava POP e nao POD", async () => {
  const { client, writes } = fakeClient({
    selects: { lalamove_stops: { id: "stop-1", stop_index: 0 } },
  });
  const row: InboundRow = { ...ROW, stopId: "stop-1", mediaUrl: "https://cdn/zap/foto.jpg", text: "" };
  const result = await executeInboundPlan(client, planFor("", "", row), row);

  const proof = writes.find((w) => w.table === "lalamove_stop_proofs");
  if (!proof) throw new Error("nao gravou comprovante");
  if (proof.values.pop_image_url !== "https://cdn/zap/foto.jpg") throw new Error("foto nao foi para POP");
  if (proof.values.pod_image_url !== undefined) throw new Error("foto de coleta vazou para POD");
  if (proof.values.pop_status !== "picked_up") throw new Error("status POP errado");
  if (!result.applied.includes("stop_proof:pop#0")) throw new Error("efeito nao registrado: " + result.applied);
});

Deno.test("item 36: foto na entrega grava POD, nao POP", async () => {
  const { client, writes } = fakeClient({
    selects: { lalamove_stops: { id: "stop-2", stop_index: 1 } },
  });
  const row: InboundRow = { ...ROW, stopId: "stop-2", mediaUrl: "https://cdn/zap/entrega.jpg", text: "" };
  const result = await executeInboundPlan(client, planFor("", "", row), row);

  const proof = writes.find((w) => w.table === "lalamove_stop_proofs");
  if (!proof) throw new Error("nao gravou comprovante");
  if (proof.values.pod_image_url !== "https://cdn/zap/entrega.jpg") throw new Error("foto nao foi para POD");
  if (proof.values.pop_image_url !== undefined) throw new Error("foto de entrega vazou para POP");
  if (proof.values.pod_status !== "delivered") throw new Error("status POD errado");
  if (!result.applied.includes("stop_proof:pod#1")) throw new Error("efeito nao registrado: " + result.applied);
});

Deno.test("item 36: sem parada conhecida a foto nao vai para coluna errada", async () => {
  const { client, writes } = fakeClient({ selects: { lalamove_stops: null } });
  const row: InboundRow = { ...ROW, stopId: "stop-x", mediaUrl: "https://cdn/zap/foto.jpg", text: "" };
  const result = await executeInboundPlan(client, planFor("", "", row), row);

  if (writes.some((w) => w.table === "lalamove_stop_proofs")) throw new Error("gravou sem tipificacao");
  if (!result.skipped.some((s) => s.reason === "comprovante_sem_tipificacao")) {
    throw new Error("deveria pular: " + JSON.stringify(result.skipped));
  }
});
