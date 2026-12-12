import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { dispatchAlertChannel, opsAlertPriority } from "./ops-alert-channel.ts";

function clienteFake(resposta: { error: unknown } = { error: null }) {
  const chamadas: Array<{ name: string; args: Record<string, unknown> }> = [];
  return {
    chamadas,
    rpc(name: string, args?: Record<string, unknown>) {
      chamadas.push({ name, args: args ?? {} });
      return Promise.resolve(resposta);
    },
  };
}

const draft = {
  type: "MESSAGING_BUDGET_EXCEEDED",
  severity: "CRITICAL" as const,
  title: "Mensageria estourou o teto mensal",
  message: "Teto atingido",
  metadata: { month: "2026-12" },
  alertId: "11111111-1111-1111-1111-111111111111",
};

Deno.test("enfileira job notification com o payload que send-notification exige", async () => {
  const cliente = clienteFake();
  await dispatchAlertChannel(cliente, draft);

  assertEquals(cliente.chamadas.length, 1);
  const { name, args } = cliente.chamadas[0];
  assertEquals(name, "add_job");
  assertEquals(args.p_type, "notification");
  assertEquals(args.p_priority, 9);
  assertEquals(args.p_max_attempts, 3);
  assertEquals(args.p_dedup_key, `ops-alert:${draft.type}:${draft.alertId}`);
  assertEquals(args.p_payload, {
    alert_id: draft.alertId,
    type: draft.type,
    severity: "CRITICAL",
    title: draft.title,
    message: draft.message,
    metadata: { month: "2026-12", alert_factory: "ops-alerts" },
  });
});

Deno.test("WARNING usa prioridade 7 e INFO tambem", () => {
  assertEquals(opsAlertPriority("WARNING"), 7);
  assertEquals(opsAlertPriority("INFO"), 7);
  assertEquals(opsAlertPriority("CRITICAL"), 9);
});

Deno.test("alerta sem id nao enfileira (send-notification grava desfecho pelo id)", async () => {
  const cliente = clienteFake();
  await dispatchAlertChannel(cliente, { ...draft, alertId: undefined });
  assertEquals(cliente.chamadas.length, 0);
});

Deno.test("rpc com erro nao lanca: alerta ja gravado e o canal tenta sozinho", async () => {
  const cliente = clienteFake({ error: { message: "boom" } });
  await dispatchAlertChannel(cliente, draft);
  assertEquals(cliente.chamadas.length, 1);
});

Deno.test("rpc que explode nao lanca", async () => {
  const cliente = {
    rpc() {
      throw new Error("sem fila");
    },
  };
  await dispatchAlertChannel(cliente, draft);
});