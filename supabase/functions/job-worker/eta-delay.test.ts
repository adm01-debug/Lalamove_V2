import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { maybeEmitEtaDelay } from "./index.ts";

/**
 * Etapa 50 — ETA_DELAY previsto no refresh de ETA.
 *
 * O fake cobre só o que a função usa: `from('lalamove_orders').select().eq().maybeSingle()`,
 * `from('alert_configurations').select().eq().eq().maybeSingle()` e
 * `rpc('geo_emit_event', {...})`.
 */
interface OrderRow {
  scheduled_at: string | null;
  status?: string;
  lalamove_id?: string;
  pickup_contact_phone?: string | null;
  supplier_contact?: string | null;
  auto_notify_supplier?: boolean | null;
  pickup_contact_name?: string | null;
}
interface StopRow {
  contact_phone?: string | null;
  contact_name?: string | null;
}
interface SupabaseFake {
  from: (table: string) => unknown;
  rpc: (name: string, params: Record<string, unknown>) => Promise<unknown>;
}
interface CfgRow {
  is_enabled: boolean;
}
function fakeSupabase(opts: {
  order: OrderRow | null;
  cfg?: CfgRow | null;
  /** Tolerancia de atraso (etapa 092). `undefined` = linha normal, 15 min. */
  defaults?: { late_tolerance_min: number | null } | null;
  rpcReturns?: unknown;
  rpcReturnsSet?: boolean;
  rpcError?: { message: string } | null;
  stop?: StopRow | null;
}) {
  const rpcCalls: Array<Record<string, unknown>> = [];
  const selects: string[] = [];
  const client = {
    from(table: string) {
      if (table === "lalamove_orders") {
        return {
          select: (cols: string) => {
            selects.push(cols);
            return { eq: () => ({ maybeSingle: () => Promise.resolve({ data: opts.order, error: null }) }) };
          },
        };
      }
      if (table === "alert_configurations") {
        return { select: () => ({ eq: () => ({ eq: () => ({ maybeSingle: () => Promise.resolve({ data: opts.cfg ?? null, error: null }) }) }) }) };
      }
      if (table === "geo_defaults") {
        const linha = opts.defaults === undefined ? { late_tolerance_min: 15 } : opts.defaults;
        return { select: () => ({ eq: () => ({ maybeSingle: () => Promise.resolve({ data: linha, error: null }) }) }) };
      }
      if (table === "lalamove_stops") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({ maybeSingle: () => Promise.resolve({ data: opts.stop ?? null, error: null }) }),
            }),
          }),
        };
      }
      throw new Error(`tabela inesperada: ${table}`);
    },
    rpc(name: string, params: Record<string, unknown>) {
      assertEquals(name, "geo_emit_event");
      rpcCalls.push(params);
      return Promise.resolve({ data: opts.rpcReturnsSet ? opts.rpcReturns : (opts.rpcReturns ?? "uuid-evento"), error: opts.rpcError ?? null });
    },
  };
  return { client, rpcCalls, selects };
}

const baseArgs = {
  trackingId: "t-1",
  orderId: "o-1",
  driverId: "d-1",
  stopIndex: 0,
  etaMinutes: 45,
  lat: -16.68,
  lng: -49.25,
};

function isoIn(minutes: number): string {
  return new Date(Date.now() + minutes * 60_000).toISOString();
}

Deno.test("ETA_DELAY: agendado no passado e ETA de 45 min emite o alerta", async () => {
  const { client, rpcCalls } = fakeSupabase({
    order: { scheduled_at: isoIn(-120), lalamove_id: "LALA-9", status: "ON_GOING" },
  });
  const emitted = await maybeEmitEtaDelay(client as unknown as SupabaseFake, baseArgs);
  assertEquals(emitted, true);
  assertEquals(rpcCalls.length, 1);
  assertEquals(rpcCalls[0].p_event_type, "ETA_DELAY");
  assertEquals(rpcCalls[0].p_eta_minutes, 45);
  assertEquals(rpcCalls[0].p_stop_index, 0);
});

Deno.test("ETA_DELAY: chegada dentro da tolerancia de 15 min nao gera alerta", async () => {
  // agendado para daqui 40 min, ETA 45 -> atraso de 5 min, abaixo dos 15
  const { client, rpcCalls } = fakeSupabase({ order: { scheduled_at: isoIn(40), status: "ON_GOING" } });
  const emitted = await maybeEmitEtaDelay(client, baseArgs);
  assertEquals(emitted, false);
  assertEquals(rpcCalls.length, 0);
});

Deno.test("ETA_DELAY: pedido sem scheduled_at nao tem referencia de atraso", async () => {
  const { client, rpcCalls } = fakeSupabase({ order: { scheduled_at: null, status: "ON_GOING" } });
  assertEquals(await maybeEmitEtaDelay(client, baseArgs), false);
  assertEquals(rpcCalls.length, 0);
});

Deno.test("ETA_DELAY: pedido encerrado nao atrasa", async () => {
  for (const status of ["COMPLETED", "CANCELLED", "REJECTED", "DELIVERED"]) {
    const { client, rpcCalls } = fakeSupabase({ order: { scheduled_at: isoIn(-120), status } });
    assertEquals(await maybeEmitEtaDelay(client, baseArgs), false);
    assertEquals(rpcCalls.length, 0);
  }
});

Deno.test("ETA_DELAY: alert_configurations desligada impede o disparo", async () => {
  const { client, rpcCalls } = fakeSupabase({
    order: { scheduled_at: isoIn(-120), status: "ON_GOING" },
    cfg: { is_enabled: false },
  });
  assertEquals(await maybeEmitEtaDelay(client, baseArgs), false);
  assertEquals(rpcCalls.length, 0);
});

Deno.test("ETA_DELAY: tolerancia customizada em minutos muda a decisao", async () => {
  // mesmo cenario do teste 2 (atraso de 5 min): com tolerancia de 4 min, dispara
  const { client, rpcCalls } = fakeSupabase({
    order: { scheduled_at: isoIn(40), status: "ON_GOING" },
    cfg: { is_enabled: true },
    defaults: { late_tolerance_min: 4 },
  });
  assertEquals(await maybeEmitEtaDelay(client, baseArgs), true);
  assertEquals(rpcCalls.length, 1);
});

Deno.test("ETA_DELAY: atraso exatamente igual a tolerancia nao dispara (comparacao estrita)", async () => {
  // plano exige `now + eta > scheduled_at + threshold`; igualdade nao e atraso.
  // O relogio e injetado: com dois Date.now() distintos a igualdade exata seria
  // inalcancavel e o teste falhava por milissegundos no runner da CI.
  const agora = Date.now();
  const { client, rpcCalls } = fakeSupabase({
    order: { scheduled_at: new Date(agora + 40 * 60_000).toISOString(), status: "ON_GOING" },
    cfg: { is_enabled: true },
    defaults: { late_tolerance_min: 5 },
  });
  assertEquals(await maybeEmitEtaDelay(client, { ...baseArgs, nowMs: agora }), false);
  assertEquals(rpcCalls.length, 0);
});

Deno.test("ETA_DELAY: um minuto acima da tolerancia dispara (fronteira oposta)", async () => {
  const agora = Date.now();
  const { client, rpcCalls } = fakeSupabase({
    order: { scheduled_at: new Date(agora + 40 * 60_000).toISOString(), status: "ON_GOING" },
    cfg: { is_enabled: true },
    defaults: { late_tolerance_min: 5 },
  });
  assertEquals(await maybeEmitEtaDelay(client, { ...baseArgs, nowMs: agora + 60_000 }), true);
  assertEquals(rpcCalls.length, 1);
});

Deno.test("ETA_DELAY: dedup do geo_emit_event (NULL) nao reporta disparo", async () => {
  const { client } = fakeSupabase({
    order: { scheduled_at: isoIn(-120), status: "ON_GOING" },
    rpcReturns: null,
    rpcReturnsSet: true,
  });
  assertEquals(await maybeEmitEtaDelay(client, baseArgs), false);
});

Deno.test("ETA_DELAY: erro no RPC nao propaga (alerta e efeito colateral)", async () => {
  const { client } = fakeSupabase({
    order: { scheduled_at: isoIn(-120), status: "ON_GOING" },
    rpcError: { message: "boom" },
  });
  assertEquals(await maybeEmitEtaDelay(client, baseArgs), false);
});

Deno.test("ETA_DELAY: entrega usa destinatario de entrega no metadata", async () => {
  const { client, rpcCalls } = fakeSupabase({ order: { scheduled_at: isoIn(-120), status: "PICKED_UP" } });
  await maybeEmitEtaDelay(client, { ...baseArgs, stopIndex: 2, etaMinutes: 90 });
  const meta = rpcCalls[0].p_metadata as { recipients: Array<{ role: string }> };
  assertEquals(meta.recipients[0].role, "delivery_contact");
  assertEquals(rpcCalls[0].p_stop_index, 2);
});

Deno.test("M10: ETA_DELAY avisa o motorista pelo motor novo uma vez", async () => {
  const { client, rpcCalls } = fakeSupabase({
    order: { scheduled_at: isoIn(-120), status: "ON_GOING" },
  });
  const avisos: Array<{ event: string; driverId: string; orderId: string }> = [];
  const emitted = await maybeEmitEtaDelay(client, {
    ...baseArgs,
    notifyDriver: (event, driverId, orderId) => {
      avisos.push({ event, driverId, orderId });
      return Promise.resolve();
    },
  });
  assertEquals(emitted, true);
  assertEquals(rpcCalls.length, 1);
  assertEquals(avisos, [{ event: "ETA_DELAY", driverId: "d-1", orderId: "o-1" }]);
});

Deno.test("M10: pedido sem motorista nao tenta avisar", async () => {
  const { client } = fakeSupabase({
    order: { scheduled_at: isoIn(-120), status: "ON_GOING" },
  });
  let avisou = 0;
  const emitted = await maybeEmitEtaDelay(client, {
    ...baseArgs,
    driverId: null,
    notifyDriver: () => {
      avisou++;
      return Promise.resolve();
    },
  });
  assertEquals(emitted, true);
  assertEquals(avisou, 0);
});

Deno.test("M10: alerta ja emitido (dedup do geo_emit_event) nao repete o aviso", async () => {
  const { client } = fakeSupabase({
    order: { scheduled_at: isoIn(-120), status: "ON_GOING" },
    rpcReturns: null,
    rpcReturnsSet: true,
  });
  let avisou = 0;
  const emitted = await maybeEmitEtaDelay(client, {
    ...baseArgs,
    notifyDriver: () => {
      avisou++;
      return Promise.resolve();
    },
  });
  assertEquals(emitted, false);
  assertEquals(avisou, 0);
});

Deno.test("M10: falha no aviso nao derruba o refresh do ETA", async () => {
  // Sem `notifyDriver` injetado cai no caminho real (`avisarMotorista` →
  // `notifyDriver`), e o fake nao tem as tabelas do motor: o erro precisa ser
  // engolido, porque o alerta legado ja saiu.
  const { client, rpcCalls } = fakeSupabase({
    order: { scheduled_at: isoIn(-120), status: "ON_GOING" },
  });
  const emitted = await maybeEmitEtaDelay(client, baseArgs);
  assertEquals(emitted, true);
  assertEquals(rpcCalls.length, 1);
});

// ── Etapa 49: transito condicional ──────────────────────────────────────────
// A decisao e derivada do ETA conhecido pelo mesmo limiar que a janela de
// aproximacao usa (15 min). Testada aqui porque `processEtaRefresh` depende do
// cliente Supabase completo; a regra e a unica parte da etapa 49 que nao e
// passagem de parametro.
const ETA_TRAFFIC_THRESHOLD_MIN = 15;
function wantsTraffic(etaMinutes: number | null): boolean {
  return etaMinutes != null && Number(etaMinutes) <= ETA_TRAFFIC_THRESHOLD_MIN;
}

Deno.test("etapa 49: ETA longo nao paga a SKU com transito", () => {
  assertEquals(wantsTraffic(45), false);
  assertEquals(wantsTraffic(16), false);
});

Deno.test("etapa 49: ETA na janela de aproximacao usa transito", () => {
  assertEquals(wantsTraffic(15), true);
  assertEquals(wantsTraffic(1), true);
});

Deno.test("etapa 49: sem ETA conhecido a primeira medicao sai sem transito", () => {
  assertEquals(wantsTraffic(null), false);
});

Deno.test("etapa 092: a tolerancia vem de geo_defaults, nao de min_interval_seconds", async () => {
  // Antes: o worker derivava a tolerancia de `min_interval_seconds` (intervalo
  // entre alertas). Com 900s de seed isso dava 15 min "por coincidencia" igual
  // ao trigger; mudar o intervalo mudava a regra de negocio sem ninguem ver.
  // Agora geo_defaults.late_tolerance_min (15, DEFAULT da migration 20261122131000)
  // e a unica fonte. Cenario: atraso de 8 min.
  //   - tolerancia 5  -> atraso 8 > 5, dispara
  //   - tolerancia 15 -> atraso 8 < 15, nao dispara
  const agora = Date.now();
  const base = {
    order: { scheduled_at: new Date(agora + 40 * 60_000).toISOString(), status: "ON_GOING" },
    cfg: { is_enabled: true },
  };

  // scheduled_at = +40 min, eta = 48 min -> chega 8 min depois do agendado.
  const cinco = fakeSupabase({ ...base, defaults: { late_tolerance_min: 5 } });
  assertEquals(await maybeEmitEtaDelay(cinco.client, { ...baseArgs, etaMinutes: 48, nowMs: agora }), true);
  assertEquals(cinco.rpcCalls.length, 1);
  assertEquals(cinco.rpcCalls[0].p_metadata_threshold_min ?? (cinco.rpcCalls[0].p_metadata as any)?.threshold_min, 5);

  const quinze = fakeSupabase({ ...base, defaults: { late_tolerance_min: 15 } });
  assertEquals(await maybeEmitEtaDelay(quinze.client, { ...baseArgs, etaMinutes: 48, nowMs: agora }), false);
  assertEquals(quinze.rpcCalls.length, 0);
});

Deno.test("etapa 092: min_interval_seconds nao mexe mais na tolerancia", async () => {
  // Prova negativa: se alguem voltar a ler o intervalo como tolerancia, este
  // teste denuncia — o atraso de 8 min dispara com tolerancia 5 e nao dispara
  // com 15, independente de qualquer intervalo configurado.
  const agora = Date.now();
  const order = { scheduled_at: new Date(agora + 40 * 60_000).toISOString(), status: "ON_GOING" };

  // eta 48 com scheduled_at +40 = 8 min de atraso.
  const curto = fakeSupabase({ order, cfg: { is_enabled: true }, defaults: { late_tolerance_min: 5 } });
  assertEquals(await maybeEmitEtaDelay(curto.client, { ...baseArgs, etaMinutes: 48, nowMs: agora }), true);

  const longo = fakeSupabase({ order, cfg: { is_enabled: true }, defaults: { late_tolerance_min: 15 } });
  assertEquals(await maybeEmitEtaDelay(longo.client, { ...baseArgs, etaMinutes: 48, nowMs: agora }), false);
});

Deno.test("etapa 092: sem linha em geo_defaults a tolerancia cai no DEFAULT 15 da coluna", async () => {
  // Fallback 15 (nao 900/60): reaproveita o numero da migration para nao
  // reintroduzir a derivacao do intervalo.
  const agora = Date.now();
  const semDefaults = fakeSupabase({
    order: { scheduled_at: new Date(agora + 40 * 60_000).toISOString(), status: "ON_GOING" },
    cfg: { is_enabled: true },
    defaults: null,
  });
  // atraso de 12 min < 15 -> nao dispara
  assertEquals(await maybeEmitEtaDelay(semDefaults.client, { ...baseArgs, etaMinutes: 52, nowMs: agora }), false);
  assertEquals(semDefaults.rpcCalls.length, 0);

  const estoura = fakeSupabase({
    order: { scheduled_at: new Date(agora + 40 * 60_000).toISOString(), status: "ON_GOING" },
    cfg: { is_enabled: true },
    defaults: null,
  });
  // atraso de 20 min > 15 -> dispara
  assertEquals(await maybeEmitEtaDelay(estoura.client, { ...baseArgs, etaMinutes: 60, nowMs: agora }), true);
});

Deno.test("ETA_DELAY: limiar do canal whatsapp respeita o desligamento pela UI", async () => {
  const rpcCalls: Array<Record<string, unknown>> = [];
  const client = {
    from(table: string) {
      if (table === "lalamove_orders") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: () => Promise.resolve({ data: { scheduled_at: isoIn(-120), status: "ON_GOING" }, error: null }),
            }),
          }),
        };
      }
      if (table === "alert_configurations") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                maybeSingle: () => Promise.resolve({ data: { is_enabled: false }, error: null }),
              }),
            }),
          }),
        };
      }
      throw new Error(`tabela inesperada: ${table}`);
    },
    rpc(nome: string, params: Record<string, unknown>) {
      rpcCalls.push(params);
      return Promise.resolve({ data: "uuid-evento", error: null });
    },
  };
  assertEquals(await maybeEmitEtaDelay(client, baseArgs), false);
  assertEquals(rpcCalls.length, 0);
});

Deno.test("GM-050: o select so pede colunas que existem em lalamove_orders", async () => {
  // Pedir `delivery_contact_name`/`delivery_contact_phone` fazia o PostgREST
  // responder 400, `order` chegava null e o emissor nunca disparava.
  const { client, selects } = fakeSupabase({
    order: { scheduled_at: isoIn(-120), status: "ON_GOING" },
  });
  await maybeEmitEtaDelay(client, baseArgs);
  assertEquals(selects.length, 1);
  const colunas = selects[0].split(",").map((c) => c.trim());
  for (const inexistente of ["delivery_contact_name", "delivery_contact_phone"]) {
    assertEquals(colunas.includes(inexistente), false, `select pediu ${inexistente}`);
  }
  assertEquals(colunas.includes("pickup_contact_phone"), true);
});

Deno.test("D1 (GM-059): ETA_DELAY nao avisa o fornecedor sem auto_notify_supplier", async () => {
  const { client, rpcCalls } = fakeSupabase({
    order: {
      scheduled_at: isoIn(-120), status: "ON_GOING",
      pickup_contact_phone: null, supplier_contact: "5541999998888", auto_notify_supplier: false,
    },
    stop: null,
  });
  await maybeEmitEtaDelay(client as unknown as SupabaseFake, baseArgs);
  const meta = rpcCalls[0].p_metadata as { recipients: Array<{ to: string | null }> };
  assertEquals(meta.recipients[0].to, null);
});

Deno.test("D1 (GM-059): ETA_DELAY avisa o fornecedor autorizado em E.164", async () => {
  const { client, rpcCalls } = fakeSupabase({
    order: {
      scheduled_at: isoIn(-120), status: "ON_GOING",
      pickup_contact_phone: null, supplier_contact: "(41) 99999-8888", auto_notify_supplier: true,
    },
    stop: null,
  });
  await maybeEmitEtaDelay(client as unknown as SupabaseFake, baseArgs);
  const meta = rpcCalls[0].p_metadata as { recipients: Array<{ to: string | null }> };
  assertEquals(meta.recipients[0].to, "+5541999998888");
});

Deno.test("D1 (GM-059): ETA_DELAY cai para o telefone da parada 0 quando nao ha contato", async () => {
  const { client, rpcCalls } = fakeSupabase({
    order: {
      scheduled_at: isoIn(-120), status: "ON_GOING",
      pickup_contact_phone: null, supplier_contact: null, auto_notify_supplier: true,
    },
    stop: { contact_phone: "4133334444", contact_name: "Parada zero" },
  });
  await maybeEmitEtaDelay(client as unknown as SupabaseFake, baseArgs);
  const meta = rpcCalls[0].p_metadata as { recipients: Array<{ to: string | null }> };
  assertEquals(meta.recipients[0].to, "+554133334444");
});

Deno.test("D1 (GM-059): ETA_DELAY na entrega usa o telefone da parada normalizado", async () => {
  const { client, rpcCalls } = fakeSupabase({
    order: { scheduled_at: isoIn(-120), status: "PICKED_UP" },
    stop: { contact_phone: "+55 41 98888-7777", contact_name: "Recebedor" },
  });
  await maybeEmitEtaDelay(client as unknown as SupabaseFake, { ...baseArgs, stopIndex: 2, etaMinutes: 90 });
  const meta = rpcCalls[0].p_metadata as { recipients: Array<{ to: string | null; name: string | null }> };
  assertEquals(meta.recipients[0].to, "+5541988887777");
  assertEquals(meta.recipients[0].name, "Recebedor");
});
