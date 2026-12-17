import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  BUDGET_WARN_RATIO,
  budgetLevel,
  failureRate,
  monthKey,
  monthStartDay,
  CHANNEL_NOTICE_MAX_HOURS,
  channelNoticeAlert,
  runMessagingOpsAlerts,
  settledFailureRate,
  stuckPending,
} from "./ops-alerts.ts";

/** Etapas 129 e 141 do plano de mensageria. */

const NOW = new Date("2026-12-14T12:00:00.000Z");

function minutesAgo(min: number): string {
  return new Date(NOW.getTime() - min * 60_000).toISOString();
}

interface FakeOptions {
  settings?: Record<string, unknown> | null;
  usage?: Array<{ cost_cents: number }>;
  ledger?: Array<{ status: string; created_at: string }>;
  /** Item 394: ultimo aviso de instancia do Zapp (`channel.status`). */
  channelNotices?: Array<{ created_at: string; metadata: Record<string, unknown> }>;
  openAlerts?: string[];
  inserts?: Array<Record<string, unknown>>;
}

function fakeClient(opts: FakeOptions = {}) {
  const rowsFor = (table: string): Array<Record<string, unknown>> => {
    if (table === "messaging_usage") return opts.usage ?? [];
    if (table === "notification_messages") return opts.ledger ?? [];
    if (table === "alerts") {
      return (opts.openAlerts ?? []).map((type) => ({ id: `alerta-${type}`, type }));
    }
    return [];
  };

  const client = {
    from(table: string) {
      // deno-lint-ignore no-explicit-any
      const chain: any = {
        select: () => chain,
        eq: () => chain,
        gte: () => chain,
        lte: () => chain,
        in: () => chain,
        order: () => chain,
        limit: () => chain,
        maybeSingle: () =>
          Promise.resolve({
            data: table === "messaging_settings" ? (opts.settings ?? null) : null,
            error: null,
          }),
        insert: (row: Record<string, unknown>) => {
          (opts.inserts ??= []).push(row);
          // `raiseAlert` pede o id de volta para enfileirar a entrega no canal.
          // deno-lint-ignore no-explicit-any
          const depois: any = {
            select: () => depois,
            single: () =>
              Promise.resolve({
                data: { id: `alerta-criado-${(opts.inserts ?? []).length}` },
                error: null,
              }),
            then: (resolve: (value: unknown) => void) =>
              Promise.resolve({ error: null }).then(resolve),
          };
          return depois;
        },
        then: (resolve: (value: unknown) => void) => {
          let rows = rowsFor(table);
          // Item 394: a leitura do aviso de instancia filtra por `event`; sem o
          // filtro o fake devolveria o ledger inteiro como se fosse o aviso.
          if (table === "notification_messages" && filteredEvent) {
            rows = (opts.channelNotices ?? []) as unknown as Array<Record<string, unknown>>;
          }
          // O filtro de tipo do alerta aberto e o unico `.eq` que importa aqui.
          if (table === "alerts" && filteredType) {
            rows = rows.filter((row) => (row as { type?: string }).type === filteredType);
          }
          resolve({ data: rows, error: null });
        },
      };
      let filteredType: string | null = null;
      let filteredEvent: string | null = null;
      chain.eq = (column: string, value: unknown) => {
        if (table === "alerts" && column === "type") filteredType = String(value);
        if (table === "notification_messages" && column === "event") filteredEvent = String(value);
        return chain;
      };
      return chain;
    },
  };
  return client;
}

/** Env injetado: o teste nao precisa de `--allow-env` nem do Zapp real. */
function envOf(values: Record<string, string>): (key: string) => string | null {
  return (key) => values[key] ?? null;
}

const OFF = { whatsapp_provider: "off", sms_provider: "none", shadow_mode: true };

Deno.test("129: teto avisa em 80% e estoura em 100%", () => {
  assertEquals(budgetLevel(0, 10_000), "ok");
  assertEquals(budgetLevel(7_999, 10_000), "ok");
  assertEquals(budgetLevel(Math.ceil(10_000 * BUDGET_WARN_RATIO), 10_000), "warn");
  assertEquals(budgetLevel(10_000, 10_000), "exceeded");
  // Sem teto configurado nao existe alerta: 0 e "sem limite", nao "sem verba".
  assertEquals(budgetLevel(50_000, 0), "ok");
});

Deno.test("129: 80% do teto vira alerta com o mes no metadata", async () => {
  const inserts: Array<Record<string, unknown>> = [];
  const client = fakeClient({
    settings: { ...OFF, monthly_budget_cents: 10_000 },
    usage: [{ cost_cents: 4_000 }, { cost_cents: 4_500 }],
    inserts,
  });
  const result = await runMessagingOpsAlerts(client as never, NOW);
  assertEquals(result.budget, "warn");
  assertEquals(result.created, ["MESSAGING_BUDGET_WARNING"]);
  assertEquals(inserts.length, 1);
  assertEquals(inserts[0].metadata, { month: monthKey(NOW), used_cents: 8_500, limit_cents: 10_000 });
});

Deno.test("129: estouro do teto vira alerta critico e nao repete se ja esta aberto", async () => {
  const inserts: Array<Record<string, unknown>> = [];
  const client = fakeClient({
    settings: { ...OFF, monthly_budget_cents: 10_000 },
    usage: [{ cost_cents: 10_200 }],
    openAlerts: ["MESSAGING_BUDGET_EXCEEDED"],
    inserts,
  });
  const result = await runMessagingOpsAlerts(client as never, NOW);
  assertEquals(result.budget, "exceeded");
  // Ja existe alerta aberto do tipo: nao duplica a cada varredura de 2 min.
  assertEquals(result.created, []);
  assertEquals(inserts.length, 0);
});

Deno.test("129: sem leitura de custo nao inventa alerta de teto", async () => {
  const client = {
    from(table: string) {
      // deno-lint-ignore no-explicit-any
      const chain: any = {
        select: () => chain,
        eq: () => chain,
        gte: () => chain,
        limit: () => chain,
        maybeSingle: () => Promise.resolve({ data: null, error: null }),
        insert: () => Promise.resolve({ error: null }),
        then: (resolve: (value: unknown) => void) =>
          resolve(table === "notification_messages" ? { data: [], error: null } : { data: null, error: "sem leitura" }),
      };
      return chain;
    },
  };
  const result = await runMessagingOpsAlerts(client as never, NOW);
  assertEquals(result.budget, null);
  assertEquals(result.created, []);
});

Deno.test("141: 4 falhas em 10 envios viram alerta de taxa", async () => {
  const inserts: Array<Record<string, unknown>> = [];
  const ledger = [
    ...Array.from({ length: 6 }, () => ({ status: "sent", created_at: minutesAgo(5) })),
    ...Array.from({ length: 4 }, () => ({ status: "failed", created_at: minutesAgo(10) })),
  ];
  const client = fakeClient({ settings: OFF, ledger, inserts });
  const result = await runMessagingOpsAlerts(client as never, NOW);
  assertEquals(result.failureRate, 0.4);
  assertEquals(result.created, ["MESSAGING_FAILURE_RATE"]);
  assertEquals(inserts[0].metadata, { month: monthKey(NOW), failed: 4, total: 10, rate: 0.4 });
});

Deno.test("141: amostra pequena nao vira alerta de taxa", () => {
  assertEquals(failureRate(1, 1), null);
  assertEquals(failureRate(4, 4), null);
  assertEquals(failureRate(5, 1), null); // 20% nao passa do limite
  assertEquals(failureRate(5, 2), 0.4);
});

Deno.test("141: mensagem presa ha mais de 15 min vira alerta de fila", async () => {
  const inserts: Array<Record<string, unknown>> = [];
  const ledger = [
    { status: "queued", created_at: minutesAgo(20) },
    { status: "queued", created_at: minutesAgo(5) },
    { status: "delivered", created_at: minutesAgo(30) },
  ];
  const client = fakeClient({ settings: OFF, ledger, inserts });
  const result = await runMessagingOpsAlerts(client as never, NOW);
  assertEquals(result.stuck, 1);
  assertEquals(result.created, ["MESSAGING_CALLBACK_STUCK"]);
  assertEquals(stuckPending(ledger, NOW), 1);
  // Enviada nao conta como falha nem como presa.
  assertEquals(settledFailureRate(ledger, NOW), { total: 1, failed: 0 });
});

Deno.test("141: provedor ligado sem credencial do Zapp vira alerta de canal", async () => {
  const semCredencial: Array<Record<string, unknown>> = [];
  const clientSem = fakeClient({ settings: { ...OFF, whatsapp_provider: "zapp" }, inserts: semCredencial });
  const sem = await runMessagingOpsAlerts(clientSem as never, NOW, envOf({}));
  assertEquals(sem.channelDown, true);
  assertEquals(sem.created, ["MESSAGING_CHANNEL_DOWN"]);

  const comCredencial: Array<Record<string, unknown>> = [];
  const clientCom = fakeClient({ settings: { ...OFF, whatsapp_provider: "zapp" }, inserts: comCredencial });
  const com = await runMessagingOpsAlerts(
    clientCom as never,
    NOW,
    envOf({ ZAPP_API_URL: "https://zapp.local", ZAPP_API_KEY: "chave" }),
  );
  assertEquals(com.channelDown, false);
  assertEquals(com.created, []);
});

Deno.test("141: provedor desligado nao alerta canal mesmo sem credencial", async () => {
  const inserts: Array<Record<string, unknown>> = [];
  const client = fakeClient({ settings: OFF, inserts });
  const result = await runMessagingOpsAlerts(client as never, NOW, envOf({}));
  assertEquals(result.channelDown, false);
  assertEquals(result.created, []);
});

Deno.test("129: mes corrente comeca no dia 1 em UTC", () => {
  assertEquals(monthStartDay(NOW), "2026-12-01");
  assertEquals(monthKey(NOW), "2026-12");
  assertEquals(monthStartDay(new Date("2026-01-31T23:59:59.000Z")), "2026-01-01");
});

/** Item 394: aviso de instancia do Zapp (`channel.status`). */

const ZAPP_OK = { ZAPP_API_URL: "https://zapp.local", ZAPP_API_KEY: "chave" };

Deno.test("394: instancia caida vira alerta critico de canal", async () => {
  const inserts: Array<Record<string, unknown>> = [];
  const client = fakeClient({
    settings: { ...OFF, whatsapp_provider: "zapp" },
    channelNotices: [{ created_at: minutesAgo(5), metadata: { state: "down", instance: "logistica" } }],
    inserts,
  });
  const result = await runMessagingOpsAlerts(client as never, NOW, envOf(ZAPP_OK));
  assertEquals(result.channelReported, "down");
  assertEquals(result.created, ["MESSAGING_CHANNEL_DOWN"]);
  assertEquals(inserts[0].severity, "CRITICAL");
  assertEquals((inserts[0].metadata as Record<string, unknown>).state, "down");
});

Deno.test("394: instancia reconectando e aviso, nao critico", async () => {
  const inserts: Array<Record<string, unknown>> = [];
  const client = fakeClient({
    settings: { ...OFF, whatsapp_provider: "zapp" },
    channelNotices: [{ created_at: minutesAgo(2), metadata: { state: "connecting" } }],
    inserts,
  });
  const result = await runMessagingOpsAlerts(client as never, NOW, envOf(ZAPP_OK));
  assertEquals(result.channelReported, "connecting");
  assertEquals(inserts[0].severity, "WARNING");
});

Deno.test("394: instancia conectada nao gera alerta", async () => {
  const inserts: Array<Record<string, unknown>> = [];
  const client = fakeClient({
    settings: { ...OFF, whatsapp_provider: "zapp" },
    channelNotices: [{ created_at: minutesAgo(1), metadata: { state: "connected" } }],
    inserts,
  });
  const result = await runMessagingOpsAlerts(client as never, NOW, envOf(ZAPP_OK));
  assertEquals(result.channelReported, "connected");
  assertEquals(result.created, []);
  assertEquals(channelNoticeAlert({ state: "connected", instance: null, occurredAt: null }), null);
});

Deno.test("394: aviso velho demais nao vale mais", async () => {
  const inserts: Array<Record<string, unknown>> = [];
  const client = fakeClient({
    settings: { ...OFF, whatsapp_provider: "zapp" },
    channelNotices: [{
      created_at: minutesAgo(CHANNEL_NOTICE_MAX_HOURS * 60 + 60),
      metadata: { state: "down" },
    }],
    inserts,
  });
  const result = await runMessagingOpsAlerts(client as never, NOW, envOf(ZAPP_OK));
  assertEquals(result.channelReported, null);
  assertEquals(result.created, []);
});

Deno.test("394: sem credencial do Zapp o aviso nao e lido", async () => {
  const inserts: Array<Record<string, unknown>> = [];
  const client = fakeClient({
    settings: { ...OFF, whatsapp_provider: "zapp" },
    channelNotices: [{ created_at: minutesAgo(1), metadata: { state: "down" } }],
    inserts,
  });
  const result = await runMessagingOpsAlerts(client as never, NOW, envOf({}));
  assertEquals(result.channelDown, true);
  assertEquals(result.channelReported, null);
  // Um alerta so: o de credencial, que e a causa raiz.
  assertEquals(result.created, ["MESSAGING_CHANNEL_DOWN"]);
});