import { assertEquals } from "jsr:@std/assert@1";
import {
  gravarTokenSeNinguemRenovou,
  planejarAtividade,
  reservarLinhaDeSync,
} from "./concurrency.ts";

// Etapa 199 (B-017).

Deno.test("atividade: primeira transicao cria", () => {
  assertEquals(planejarAtividade(42, "accepted", []), {
    criar: true,
    type: "auto_status_update",
    subject: "Status atualizado: accepted",
  });
});

Deno.test("atividade: mesma transicao no mesmo deal NAO duplica", () => {
  const plano = planejarAtividade(42, "accepted", [
    {
      deal_id: 42,
      activity_type: "auto_status_update",
      subject: "Status atualizado: accepted",
    },
  ]);
  assertEquals(plano, { criar: false, motivo: "ja-registrada" });
});

Deno.test("atividade: status diferente no mesmo deal cria", () => {
  const plano = planejarAtividade(42, "delivered", [
    {
      deal_id: 42,
      activity_type: "auto_status_update",
      subject: "Status atualizado: accepted",
    },
  ]);
  assertEquals(plano.criar, true);
});

Deno.test("atividade: mesmo status em OUTRO deal cria (a chave e o par deal+status)", () => {
  const plano = planejarAtividade(99, "accepted", [
    {
      deal_id: 42,
      activity_type: "auto_status_update",
      subject: "Status atualizado: accepted",
    },
  ]);
  assertEquals(plano.criar, true);
});

Deno.test("atividade: atividade de outro tipo com o mesmo texto nao bloqueia", () => {
  const plano = planejarAtividade(42, "accepted", [
    {
      deal_id: 42,
      activity_type: "manual_note",
      subject: "Status atualizado: accepted",
    },
  ]);
  assertEquals(plano.criar, true);
});

type RegistroEq = { coluna: string; valor: string };
function fakeTokenDb(
  data: unknown[] | null,
  error: unknown,
  log: RegistroEq[],
) {
  const filtros: RegistroEq[] = [];
  const encadeado = {
    eq(coluna: string, valor: string) {
      filtros.push({ coluna, valor });
      log.push({ coluna, valor });
      return encadeado;
    },
    select(_coluna: string) {
      return Promise.resolve({ data, error });
    },
  };
  return {
    from: (_t: string) => ({
      update: (_v: Record<string, unknown>) => encadeado,
    }),
  };
}

const lido = { id: "t1", expires_at: "2026-01-01T00:00:00.000Z" };
const renovado = {
  access_token: "a2",
  refresh_token: "r2",
  expires_at: "2026-01-02T00:00:00.000Z",
};

Deno.test("token: ganha a corrida quando o update condicional volta linha", async () => {
  const log: RegistroEq[] = [];
  const r = await gravarTokenSeNinguemRenovou(
    fakeTokenDb([{ id: "t1" }], null, log),
    lido,
    renovado,
  );
  assertEquals(r.ganhou, true);
  assertEquals(log, [
    { coluna: "id", valor: "t1" },
    { coluna: "expires_at", valor: "2026-01-01T00:00:00.000Z" },
  ]);
});

Deno.test("token: perde a corrida quando ninguem renovou por este processo (0 linhas)", async () => {
  const log: RegistroEq[] = [];
  const r = await gravarTokenSeNinguemRenovou(
    fakeTokenDb([], null, log),
    lido,
    renovado,
  );
  assertEquals(r.ganhou, false);
  assertEquals(r.erro, null);
});

Deno.test("token: erro do banco nao e confundido com derrota na corrida", async () => {
  const log: RegistroEq[] = [];
  const r = await gravarTokenSeNinguemRenovou(
    fakeTokenDb(null, { message: "boom" }, log),
    lido,
    renovado,
  );
  assertEquals(r.ganhou, false);
  assertEquals(r.erro, { message: "boom" });
});


// ---------------------------------------------------------------------------
// QA-199: claim da fila
// ---------------------------------------------------------------------------

/** Client falso: devolve o que o `select` do Supabase devolveria no update. */
function clienteQueDevolve(ids: string[] | null) {
  const chamadas: { tabela: string; valores: Record<string, unknown>; filtros: [string, string][] }[] = [];
  const client = {
    from(tabela: string) {
      const chamada = { tabela, valores: {} as Record<string, unknown>, filtros: [] as [string, string][] };
      chamadas.push(chamada);
      const passo = {
        update(valores: Record<string, unknown>) {
          chamada.valores = valores;
          return passo;
        },
        eq(coluna: string, valor: string) {
          chamada.filtros.push([coluna, valor]);
          return passo;
        },
        select() {
          return Promise.resolve({ data: ids === null ? null : ids.map((id) => ({ id })), error: null });
        },
      };
      return passo;
    },
  };
  return { client, chamadas };
}

Deno.test("claim: linha pending vira processing e conta como reservada", async () => {
  const { client, chamadas } = clienteQueDevolve(["sync-1"]);
  const r = await reservarLinhaDeSync(client as never, "sync-1");
  assertEquals(r.reservou, true);
  assertEquals(chamadas[0].tabela, "bitrix24_sync");
  assertEquals(chamadas[0].valores.sync_status, "processing");
  // Os dois filtros sao o que torna a reserva atomica.
  assertEquals(chamadas[0].filtros, [
    ["id", "sync-1"],
    ["sync_status", "pending"],
  ]);
});

Deno.test("claim: quem perde a corrida NAO reserva (select volta vazio)", async () => {
  const { client } = clienteQueDevolve([]);
  const r = await reservarLinhaDeSync(client as never, "sync-1");
  assertEquals(r.reservou, false);
});

Deno.test("claim: erro do banco nao vira reserva", async () => {
  const client = {
    from: () => ({
      update: () => ({
        eq: () => ({
          eq: () => ({
            select: () => Promise.resolve({ data: null, error: { message: "boom" } }),
          }),
        }),
      }),
    }),
  };
  const r = await reservarLinhaDeSync(client as never, "sync-1");
  assertEquals(r.reservou, false);
  assertEquals(r.erro, { message: "boom" });
});
