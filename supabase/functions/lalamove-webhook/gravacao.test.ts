// Escrita que falha no webhook: o que vira 500 (a Lalamove reenvia), o que so e
// registrado, e por que um reenvio nunca repete aviso.
import { assertEquals, assertRejects, assertThrows } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { exigirGravacao, exigirLeitura, marcarProcessado, reenvioSuperado, registrarFalha } from "./gravacao.ts";
import { applyOrderStatusUpdate } from "./orderStatusUpdate.ts";

const REDE = { code: "", message: "fetch failed" };
const ENUM = { code: "22P02", message: "invalid input value for enum" };
const logger = { log: () => {}, error: () => {} };

Deno.test("passo repetivel: falha passageira lanca, permanente e sucesso seguem", () => {
  assertThrows(() => exigirGravacao("x", { error: REDE }));
  exigirGravacao("x", { error: ENUM });
  exigirGravacao("x", { error: null });
});

Deno.test("passo que so registra nunca lanca", () => {
  registrarFalha("x", { error: REDE });
});

Deno.test("leitura do pedido que falha pede reenvio, menos em posicao do motorista", () => {
  assertThrows(() => exigirLeitura("pedido", { error: REDE }, "ORDER_STATUS_CHANGED"));
  exigirLeitura("pedido", { error: REDE }, "DRIVER_LOCATION_UPDATED");
  exigirLeitura("pedido", { error: null }, "ORDER_STATUS_CHANGED");
});

function fakeMarcacao(erros: Array<typeof REDE | null>) {
  let chamadas = 0;
  const q = { update: () => q, eq: () => Promise.resolve({ error: erros[chamadas++] ?? null }) };
  return { client: { from: () => q }, chamadas: () => chamadas };
}

Deno.test("marcacao de processado insiste e, se nao der, devolve false sem lancar", async () => {
  const volta = fakeMarcacao([REDE]);
  assertEquals(await marcarProcessado(volta.client, "w1", 0), true);
  assertEquals(volta.chamadas(), 2);

  const fora = fakeMarcacao([REDE, REDE, REDE]);
  assertEquals(await marcarProcessado(fora.client, "w1", 0), false);
  assertEquals(fora.chamadas(), 3);
});

type Falhas = { leitura?: typeof REDE; status?: typeof REDE; historico?: typeof REDE };

/** Pedido em memoria: o UPDATE so muda o status quando nao falha. */
function fakePedido(inicial: string, falhas: Falhas) {
  const pedido = { status: inicial };
  const historico: string[] = [];
  const client = {
    from(tabela: string) {
      const q = {
        select: () => q,
        eq: () => q,
        or: () => q,
        in: () => q,
        limit: () => Promise.resolve({ data: [], error: null }),
        maybeSingle: () =>
          Promise.resolve(falhas.leitura
            ? { data: null, error: falhas.leitura }
            : { data: { status: pedido.status }, error: null }),
        insert: (dados: { status?: string }) => {
          if (tabela !== "lalamove_status_history") return Promise.resolve({ error: null });
          if (falhas.historico) return Promise.resolve({ error: falhas.historico });
          historico.push(String(dados.status));
          return Promise.resolve({ error: null });
        },
        update: (dados: { status: string }) => {
          const u = {
            eq: () => u,
            select: () => {
              if (falhas.status) return Promise.resolve({ data: null, error: falhas.status });
              pedido.status = dados.status;
              return Promise.resolve({ data: [{ id: "o1" }], error: null });
            },
          };
          return u;
        },
      };
      return q;
    },
    rpc: () => Promise.resolve({ data: null, error: null }),
  };
  const aplicar = (novo: string) =>
    applyOrderStatusUpdate({ supabase: client, logger, eventType: "ORDER_STATUS_CHANGED" }, "o1", novo);
  return { aplicar, pedido, historico };
}

Deno.test("status nao gravado por falha passageira lanca, e o reenvio aplica uma unica vez", async () => {
  const falhas: Falhas = { status: REDE };
  const { aplicar, pedido } = fakePedido("ON_GOING", falhas);
  await assertRejects(() => aplicar("COMPLETED"));
  assertEquals(pedido.status, "ON_GOING");

  delete falhas.status;
  assertEquals((await aplicar("COMPLETED")).applied, true);
  // Entrega repetida depois de aplicada: efeito (aviso) nao roda de novo.
  assertEquals((await aplicar("COMPLETED")).applied, false);
});

Deno.test("status recusado pelo banco nao vira reenvio em laco", async () => {
  const { aplicar } = fakePedido("ON_GOING", { status: ENUM });
  assertEquals((await aplicar("COMPLETED")).applied, false);
});

Deno.test("historico que falha depois do status aplicado nao segura os efeitos", async () => {
  const { aplicar, pedido } = fakePedido("ON_GOING", { historico: REDE });
  assertEquals((await aplicar("CANCELLED")).applied, true);
  assertEquals(pedido.status, "CANCELLED");
});

Deno.test("falha ao ler o status atual nao e tratada como pedido inexistente", async () => {
  const { aplicar, historico } = fakePedido("ON_GOING", { leitura: REDE });
  await assertRejects(() => aplicar("COMPLETED"));
  await assertRejects(() => aplicar("MATCHED"));
  assertEquals(historico, []);
});

/** `webhook_events` em memoria, com os filtros que `reenvioSuperado` usa. */
function fakeEventos(linhas: Array<Record<string, unknown>>, erro: typeof REDE | null = null) {
  const filtros: Array<(l: Record<string, unknown>) => boolean> = [];
  const q = {
    select: () => q,
    eq: (c: string, v: unknown) => (filtros.push((l) => l[c] === v), q),
    in: (c: string, v: unknown[]) => (filtros.push((l) => v.includes(l[c])), q),
    gt: (c: string, v: string) => (filtros.push((l) => String(l[c]) > v), q),
    limit: () =>
      Promise.resolve(erro
        ? { data: null, error: erro }
        : { data: linhas.filter((l) => filtros.every((f) => f(l))), error: null }),
  };
  return { from: () => q };
}

const trocaPosterior = {
  lalamove_order_id: "L1",
  event_type: "DRIVER_CHANGED",
  processed: true,
  received_at: "2026-01-01T10:05:00Z",
};

Deno.test("reenvio de atribuicao e descartado quando a troca posterior ja foi processada", async () => {
  const superado = (linha: Record<string, unknown>, tipo = "DRIVER_ASSIGNED") =>
    reenvioSuperado(fakeEventos([linha]), tipo, "L1", "2026-01-01T10:00:00Z");

  assertEquals(await superado(trocaPosterior), true);
  assertEquals(await superado({ ...trocaPosterior, processed: false }), false);
  assertEquals(await superado({ ...trocaPosterior, received_at: "2026-01-01T09:00:00Z" }), false);
  assertEquals(await superado({ ...trocaPosterior, lalamove_order_id: "L2" }), false);
  assertEquals(await superado(trocaPosterior, "POD_STATUS_CHANGED"), false);
});

Deno.test("sem conseguir ler os eventos posteriores o reenvio nao e aplicado", async () => {
  await assertRejects(() =>
    reenvioSuperado(fakeEventos([], REDE), "DRIVER_ASSIGNED", "L1", "2026-01-01T10:00:00Z")
  );
});

Deno.test("o webhook usa a decisao certa em cada gravacao do pedido", async () => {
  const fonte = await Deno.readTextFile(new URL("./index.ts", import.meta.url));
  const vezes = (trecho: string) => fonte.split(trecho).length - 1;

  for (const oQue of [
    "'vinculo do motorista ao pedido'",
    "'comprovante da parada'",
    "'stop_proof POD'",
    "'stop_proof POP'",
    "'pod_received'",
    "'lalamove_id do pedido substituido'",
    "'pedido externo'",
  ]) {
    assertEquals(vezes(`exigirGravacao(${oQue}`), 1, oQue);
  }
  assertEquals(vezes("exigirGravacao('total do pedido'"), 2);
  assertEquals(vezes("exigirLeitura(`pedido ${lalamoveId}`"), 1);
  assertEquals(vezes("exigirLeitura(`parada do pedido ${orderUuid}`"), 1);
  assertEquals(vezes("exigirLeitura('prova atual'"), 1);
  assertEquals(vezes("await marcarProcessado(supabase, webhookId);"), 2);
  assertEquals(vezes("legacyRetry && await reenvioSuperado("), 1);
});
