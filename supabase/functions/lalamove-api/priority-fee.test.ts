// Etapa 073 (A-035): o case `priority-fee` gravava `lalamove_orders.priority_fee`
// e a trilha de auditoria mesmo quando a Lalamove RECUSAVA o aumento. O valor
// fantasma ficava na base da regra monotona (novo > atual) e bloqueava as
// tentativas legitimas seguintes de desencalhar a entrega.
//
// A garantia que este teste protege: entre a chamada a `addPriorityFee` e
// qualquer ESCRITA local tem que existir uma saida por erro. Se alguem remover
// esse bloco, o fantasma volta.
import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";

const fonte = await Deno.readTextFile(new URL("./index.ts", import.meta.url));

/** Recorta o case `priority-fee` ate o proximo `// --- Driver ---`. */
function blocoPriorityFee(): string {
  const inicio = fonte.indexOf("case 'priority-fee':");
  assert(inicio > -1, "case 'priority-fee' nao encontrado em index.ts");
  const fim = fonte.indexOf("// --- Driver ---", inicio);
  assert(fim > inicio, "marcador '// --- Driver ---' nao encontrado depois do case");
  return fonte.slice(inicio, fim);
}

const bloco = blocoPriorityFee();

/** Posicoes das ESCRITAS (o SELECT de leitura do fee atual fica de fora). */
const escritaOrder = bloco.indexOf("priority_fee: amountNum");
const escritaHistory = bloco.indexOf(".from('lalamove_priority_fee_history')");
const chamada = bloco.indexOf("addPriorityFee(");

Deno.test("073: a chamada a addPriorityFee vem antes de qualquer escrita local", () => {
  assert(chamada > -1, "addPriorityFee nao e chamada no case");
  assert(escritaOrder > -1, "nao ha UPDATE de priority_fee no case");
  assert(escritaHistory > -1, "nao ha INSERT no historico no case");
  assert(
    chamada < escritaOrder && chamada < escritaHistory,
    "addPriorityFee precisa acontecer antes de gravar; gravar primeiro deixa valor fantasma se a edge morrer",
  );
});

Deno.test("073: recusa da Lalamove interrompe o case antes das escritas", () => {
  const trechoAposChamada = bloco.slice(chamada);

  const guarda = trechoAposChamada.indexOf("if (result.error)");
  assert(guarda > -1, "nao existe guarda `if (result.error)` depois de addPriorityFee");

  const updRelativo = trechoAposChamada.indexOf("priority_fee: amountNum");
  const histRelativo = trechoAposChamada.indexOf(".from('lalamove_priority_fee_history')");

  assert(guarda < updRelativo, "a guarda de erro vem DEPOIS do UPDATE de priority_fee");
  assert(guarda < histRelativo, "a guarda de erro vem DEPOIS do INSERT no historico");

  const ateBreak = trechoAposChamada.indexOf("break;", guarda);
  assert(ateBreak > -1, "a guarda de erro nao encerra o case com break");
  assert(
    ateBreak < updRelativo && ateBreak < histRelativo,
    "o break da guarda de erro precisa vir antes das escritas",
  );
});

Deno.test("073: a recusa e registrada no log, nao silenciada", () => {
  const ateBreak = bloco.indexOf("break;", chamada);
  const trechoGuarda = bloco.slice(chamada, ateBreak);
  assert(
    trechoGuarda.includes("logger.error("),
    "recusa da Lalamove precisa gerar logger.error para o plantao enxergar",
  );
});

Deno.test("073: as regras vizinhas continuam intactas (teto de R$500 e monotonicidade)", () => {
  // Nao estava no escopo da etapa, mas se alguem mexer aqui sem querer o teste avisa.
  assert(bloco.includes("amountNum > 500"), "teto de R$ 500 sumiu");
  assert(bloco.includes("amountNum <= previous"), "regra monotona (novo > atual) sumiu");
  assertEquals(bloco.includes("toFixed(2)"), true, "normalizacao para 2 casas sumiu");
});