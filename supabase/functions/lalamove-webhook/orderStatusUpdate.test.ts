// Etapa 093 (A-054): a atribuicao de motorista precisa passar pelo helper de
// status â€” com guarda de estado terminal e linha no historico â€” e nao por um
// UPDATE cru que rebaixava pedido concluido para 'MATCHED'.
import { assertEquals } from "https://deno.land/std@0.224.0/testing/asserts.ts";
import { fromFileUrl } from "https://deno.land/std@0.224.0/path/mod.ts";
import { applyOrderStatusUpdate } from "./orderStatusUpdate.ts";

type Registro = { tabela: string; acao: string; dados: Record<string, unknown> };

function fakeSupabase(atual: string | null) {
  const registros: Registro[] = [];
  const client = {
    from(tabela: string) {
      return {
        select: () => ({
          eq: () => ({
            maybeSingle: () => Promise.resolve(
              atual === null ? { data: null, error: null } : { data: { status: atual }, error: null },
            ),
          }),
        }),
        insert: (dados: Record<string, unknown>) => {
          registros.push({ tabela, acao: "insert", dados });
          return Promise.resolve({ error: null });
        },
        update: (dados: Record<string, unknown>) => {
          registros.push({ tabela, acao: "update", dados });
          const q = {
            eq: () => q,
            select: () => Promise.resolve({ data: [{ id: "o1" }], error: null }),
          };
          return q;
        },
      };
    },
    rpc: () => Promise.resolve({ error: null }),
  };
  return { client: client as never, registros };
}

const logger = { log: () => {}, error: () => {} };

Deno.test("etapa 093: em pedido pendente a atribuicao grava MATCHED e a linha do historico", async () => {
  const { client, registros } = fakeSupabase("PENDING");
  await applyOrderStatusUpdate({ supabase: client, logger, eventType: "DRIVER_ASSIGNED" }, "o1", "MATCHED", {
    driver_id: "d1",
  });
  const historico = registros.filter((r) => r.tabela === "lalamove_status_history");
  assertEquals(historico.length, 1);
  assertEquals(historico[0].dados.status, "MATCHED");
  assertEquals(historico[0].dados.old_status, "PENDING");
});

Deno.test("etapa 093: troca de motorista em pedido vivo vira linha de historico, sem regredir status", async () => {
  const { client, registros } = fakeSupabase("ON_GOING");
  await applyOrderStatusUpdate({ supabase: client, logger, eventType: "DRIVER_CHANGED" }, "o1", "MATCHED", {
    driver_id: "d2",
  });
  const updates = registros.filter((r) => r.tabela === "lalamove_orders" && r.acao === "update");
  assertEquals(updates.length, 0);
  const historico = registros.filter((r) => r.tabela === "lalamove_status_history");
  assertEquals(historico.length, 1);
  assertEquals(historico[0].dados.status, "ON_GOING");
  assertEquals(historico[0].dados.change_reason, "Webhook: DRIVER_CHANGED (motorista trocado)");
});

Deno.test("etapa 093: DRIVER_ASSIGNED atrasado NAO rebaixa pedido concluido", async () => {
  const { client, registros } = fakeSupabase("COMPLETED");
  await applyOrderStatusUpdate({ supabase: client, logger, eventType: "DRIVER_ASSIGNED" }, "o1", "MATCHED");
  const updates = registros.filter((r) => r.tabela === "lalamove_orders" && r.acao === "update");
  assertEquals(updates.length, 0);
  // o pedido continua COMPLETED; o evento fica registrado como ignorado
  const historico = registros.filter((r) => r.tabela === "lalamove_status_history");
  assertEquals(historico.length, 1);
  assertEquals(historico[0].dados.status, "COMPLETED");
  assertEquals((historico[0].dados.metadata as Record<string, unknown>).ignored, true);
});

Deno.test("etapa 093: pedido inexistente nao vira escrita fantasma", async () => {
  const { client, registros } = fakeSupabase(null);
  await applyOrderStatusUpdate({ supabase: client, logger, eventType: "DRIVER_ASSIGNED" }, "sumiu", "MATCHED");
  assertEquals(registros.length, 0);
});

Deno.test("etapa 093: o caso DRIVER_ASSIGNED nao escreve status por fora do helper", async () => {
  const fonte = Deno.readTextFileSync(fromFileUrl(new URL("./index.ts", import.meta.url)));
  // A regressao original era exatamente esta linha: status indo junto do patch do motorista.
  assertEquals(/driver_id: driverId, status: 'MATCHED'/.test(fonte), false);
  assertEquals(/await updateOrderStatus\(orderUuid, 'MATCHED'/.test(fonte), true);
});
// Etapa 068: o despacho dos efeitos colaterais (contar entrega, avisar) depende de
// saber se a transicao realmente aplicou e qual era o status anterior.
// LA-06 / RB-090: a transicao REAL alimenta o barramento (`corrida.status`);
// o pedido intocado (transicao ignorada) nao publica nada.
function fakeSupabaseComMalha(atual: string | null, temDestino: boolean) {
  const rpcs: { nome: string; args: Record<string, unknown> }[] = [];
  const client = {
    from(tabela: string) {
      const q = {
        select: () => q,
        eq: () => q,
        or: () => q,
        in: () => q,
        limit: () =>
          Promise.resolve({ data: temDestino ? [{ nome: "loggi.eventos" }] : [], error: null }),
        maybeSingle: () =>
          Promise.resolve(
            atual === null
              ? { data: null, error: null }
              : tabela === "lalamove_orders"
                ? { data: { status: atual, id: "o1", lalamove_id: "L-1", driver_id: "d1" }, error: null }
                : { data: null, error: null },
          ),
        insert: () => Promise.resolve({ error: null }),
        update: () => {
          const u = { eq: () => u, select: () => Promise.resolve({ data: [{ id: "o1" }], error: null }) };
          return u;
        },
      };
      return q;
    },
    rpc: (nome: string, args: Record<string, unknown>) => {
      if (nome === "eventos_publicar") rpcs.push({ nome, args });
      return Promise.resolve({ data: "e1", error: null });
    },
  };
  return { client: client as never, rpcs };
}

Deno.test("LA-06: pedido concluido publica corrida.status COMPLETED na malha", async () => {
  const { client, rpcs } = fakeSupabaseComMalha("PICKED_UP", true);
  const r = await applyOrderStatusUpdate(
    { supabase: client, logger, eventType: "ORDER_COMPLETED" },
    "o1",
    "COMPLETED",
  );
  assertEquals(r.applied, true);
  // PICKED_UP entrou junto do COMPLETED: o Loggi nao recebe o evento do meio.
  assertEquals(rpcs.length, 2);
  assertEquals(rpcs.map((c) => c.args.p_chave_unica), [
    "lalamove:corrida:o1:PICKED_UP",
    "lalamove:corrida:o1:COMPLETED",
  ]);
  assertEquals(rpcs[0].args.p_tipo, "corrida.status");
  assertEquals((rpcs[1].args.p_dados as Record<string, unknown>).status_anterior, "PICKED_UP");
});

Deno.test("LA-06: transicao ignorada (pedido ja terminal) nao publica evento", async () => {
  const { client, rpcs } = fakeSupabaseComMalha("COMPLETED", true);
  const r = await applyOrderStatusUpdate(
    { supabase: client, logger, eventType: "ORDER_STATUS_CHANGED" },
    "o1",
    "ON_GOING",
  );
  assertEquals(r.applied, false);
  assertEquals(rpcs.length, 0);
});

Deno.test("etapa 068: transicao aplicada devolve o status anterior", async () => {
  const { client } = fakeSupabase("ON_GOING");
  const r = await applyOrderStatusUpdate({ supabase: client, logger, eventType: "ORDER_STATUS_CHANGED" }, "o1", "COMPLETED");
  assertEquals(r, { oldStatus: "ON_GOING", applied: true });
});

Deno.test("etapa 068: pedido ja COMPLETED devolve oldStatus COMPLETED para nao contar a entrega duas vezes", async () => {
  const { client } = fakeSupabase("COMPLETED");
  const r = await applyOrderStatusUpdate({ supabase: client, logger, eventType: "ORDER_STATUS_CHANGED" }, "o1", "COMPLETED");
  assertEquals(r.oldStatus, "COMPLETED");
});

Deno.test("etapa 068: transicao ignorada devolve applied=false e nao dispara efeito", async () => {
  const { client } = fakeSupabase("CANCELLED");
  const r = await applyOrderStatusUpdate({ supabase: client, logger, eventType: "ORDER_STATUS_CHANGED" }, "o1", "COMPLETED");
  assertEquals(r.applied, false);
});
Deno.test("QA-126: o status cru da Lalamove vai para lalamove_orders.lalamove_status", async () => {
  const { client, registros } = fakeSupabase("ON_GOING");
  await applyOrderStatusUpdate({ supabase: client, logger, eventType: "ORDER_STATUS_CHANGED" }, "o1", "PICKED_UP", {
    lalamove_status: "PICKED_UP",
    previous_status: "ON_GOING",
  });
  const update = registros.find((r) => r.tabela === "lalamove_orders" && r.acao === "update");
  assertEquals(update?.dados.status, "PICKED_UP");
  assertEquals(update?.dados.lalamove_status, "PICKED_UP");
});

Deno.test("QA-126: evento sem status cru nao sobrescreve lalamove_status com undefined", async () => {
  const { client, registros } = fakeSupabase("PENDING");
  await applyOrderStatusUpdate({ supabase: client, logger, eventType: "DRIVER_ASSIGNED" }, "o1", "MATCHED", {
    driver_id: "d1",
  });
  const update = registros.find((r) => r.tabela === "lalamove_orders" && r.acao === "update");
  assertEquals(update?.dados.status, "MATCHED");
  assertEquals("lalamove_status" in (update?.dados ?? {}), false);
});
