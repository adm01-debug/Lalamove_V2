import { assertEquals } from "jsr:@std/assert@1";
import {
  gravarTokenSeNinguemRenovou,
  planejarAtividade,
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
