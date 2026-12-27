import { assert, assertEquals } from "jsr:@std/assert@1";
import { statusDaImportacao } from "./statusImportacao.ts";

const logger = { log: () => {}, error: () => {} };

function fakeSupabase(atual: string | null, erro: { message: string } | null = null) {
  const chain = {
    select: () => chain,
    eq: () => chain,
    maybeSingle: () =>
      Promise.resolve({ data: atual === null ? null : { status: atual }, error: erro }),
  };
  return { from: () => chain };
}

const importar = (atual: string | null, cru: unknown, erro: { message: string } | null = null) =>
  statusDaImportacao(fakeSupabase(atual, erro), logger, "LM-1", cru);

Deno.test("importacao: avanco e pedido novo gravam o status traduzido", async () => {
  assertEquals(await importar("MATCHED", "ON_GOING"), "ON_GOING");
  assertEquals(await importar(null, "CANCELED"), "CANCELLED");
});

Deno.test("importacao: regressao, pedido encerrado e status desconhecido nao gravam", async () => {
  assertEquals(await importar("PICKED_UP", "ON_GOING"), null);
  assertEquals(await importar("DELIVERING", "ON_GOING"), null);
  assertEquals(await importar("COMPLETED", "ASSIGNING_DRIVER"), null);
  assertEquals(await importar("ON_GOING", "VALOR_NOVO"), null);
});

Deno.test("importacao: falha ao ler o status atual nao grava status", async () => {
  assertEquals(await importar(null, "ON_GOING", { message: "timeout" }), null);
});

Deno.test("importacao: o upsert usa o guarda", async () => {
  const fonte = await Deno.readTextFile(new URL("./index.ts", import.meta.url));
  const inicio = fonte.indexOf("async function upsertOrderToDatabase(");
  const bloco = fonte.slice(inicio, fonte.indexOf(".upsert(order, { onConflict: 'lalamove_id' })", inicio));
  assert(bloco.includes("await statusDaImportacao("), "a importacao regride ou reabre pedido sem o guarda");
  assert(bloco.includes("...(mappedStatus ? { status: mappedStatus } : {})"));
});
