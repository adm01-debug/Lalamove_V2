/**
 * Item 804 (D-2.1-E13) - `x-request-id` ponta a ponta.
 *
 * Antes: o front mandava `x-request-id` (`src/lib/lalamove-api.ts:87`), mas a
 * edge gerava o proprio uuid em `lalamoveRequest` e nunca lia o header. O
 * codigo que o suporte via na tela nao existia no log da Lalamove.
 */
import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";

const FONTE = new URL("./index.ts", import.meta.url);
const texto = await Deno.readTextFile(FONTE);

const UUID = "123e4567-e89b-42d3-a456-426614174000";

/** Extrai `acceptRequestId` do proprio modulo (evita importar o serve). */
function carregarAceitador(): (raw: string | null | undefined) => string | undefined {
  const inicio = texto.indexOf("function acceptRequestId");
  assert(inicio > -1, "acceptRequestId sumiu do lalamove-api");
  const fim = texto.indexOf("\n}", inicio);
  // Tira as anotacoes TS para o Function() aceitar o corpo puro.
  const corpo = texto
    .slice(inicio, fim + 2)
    .replace(/: string \| null \| undefined/g, "")
    .replace(/\): string \| undefined \{/, ") {");
  return new Function(`${corpo}\nreturn acceptRequestId;`)() as (
    raw: string | null | undefined,
  ) => string | undefined;
}

Deno.test("a edge le o x-request-id da requisicao", () => {
  assert(
    texto.includes("req.headers.get('x-request-id')"),
    "o handler precisa ler x-request-id do front",
  );
});

Deno.test("lalamoveRequest usa o id da requisicao antes de gerar um novo", () => {
  assert(
    texto.includes("options.requestId ?? requestIdDaRequisicao ?? crypto.randomUUID()"),
    "o id do front precisa vencer o uuid gerado internamente",
  );
});

Deno.test("uuid valido do front e aceito", () => {
  const aceitar = carregarAceitador();
  assertEquals(aceitar(UUID), UUID);
  assertEquals(aceitar(`  ${UUID.toUpperCase()}  `), UUID.toUpperCase());
});

Deno.test("texto livre e descartado - nao vira header nem log", () => {
  const aceitar = carregarAceitador();
  assertEquals(aceitar(null), undefined);
  assertEquals(aceitar(""), undefined);
  assertEquals(aceitar("abc"), undefined);
  assertEquals(aceitar("'; DROP TABLE orders; --"), undefined);
  assertEquals(aceitar("123e4567-e89b-42d3-a456-42661417400"), undefined);
});

Deno.test("o contexto e limpo ao fim da requisicao", () => {
  assert(texto.includes("requestIdDaRequisicao = undefined;"), "falta limpar o contexto");
});
