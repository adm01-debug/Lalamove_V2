// Item 549 da auditoria de 14/12: a tela ja bloqueia o cancelamento depois da
// coleta (`evaluateOrderOperation`), mas a edge nao — chamar `cancel` direto na
// API devolvia o erro generico da Lalamove em vez de uma recusa clara.
import { assert, assertStringIncludes } from 'jsr:@std/assert@1';
import { readFileSync } from 'node:fs';

const fonte = readFileSync(new URL('./index.ts', import.meta.url), 'utf8');

const inicioCancel = fonte.indexOf("case 'cancel': {");
const inicioPriority = fonte.indexOf("case 'priority-fee': {");
const blocoCancel = fonte.slice(inicioCancel, inicioPriority);

Deno.test('cancel: 549 — a edge confere o status local antes de chamar a Lalamove', () => {
  assert(inicioCancel > 0, "o case 'cancel' sumiu do lalamove-api");
  assert(inicioPriority > inicioCancel, "a ordem dos cases mudou");
  assertStringIncludes(blocoCancel, "from('lalamove_orders')");
  assertStringIncludes(blocoCancel, '.select(\'status\')');
  assert(
    blocoCancel.indexOf("from('lalamove_orders')") < blocoCancel.indexOf('cancelOrder('),
    'a leitura do status precisa acontecer ANTES da chamada a Lalamove',
  );
});

Deno.test('cancel: 549 — pedido coletado responde 409 com codigo estavel', () => {
  assertStringIncludes(blocoCancel, "code: 'ERR_CANCELLATION_FORBIDDEN'");
  // item 575: a resposta passou a sair por jsonResponse(dados, 409, ...), entao o
  // status pode estar no objeto de opcoes original ou como argumento do helper.
  assert(/(?:status:\s*409|,\s*409\s*,)/.test(blocoCancel), 'o cancelamento pos-coleta precisa responder 409');
  assert(
    blocoCancel.includes("statusLocal === 'PICKED_UP'")
      && blocoCancel.includes("statusLocal === 'DELIVERING'")
      && blocoCancel.includes("statusLocal === 'ON_GOING'"),
    "as tres situacoes de coleta em andamento precisam recusar o cancelamento",
  );
});

Deno.test('cancel: 549 — falha ao ler o status nao cancela as cegas', () => {
  // Envelope unico (contract.ts): o codigo saiu de `code:` e foi para o inicio
  // da message, porque nao existe em ERROR_CODES. O trecho asserido abaixo e o
  // do LITERAL, nao do comentario acima dele: senao o teste passaria mesmo com
  // o `return` apagado, e a guarda que impede cancelar as cegas viraria enfeite.
  const literal = "'ERR_ORDER_STATUS_UNKNOWN: Nao foi possivel confirmar o status do pedido'";
  assertStringIncludes(blocoCancel, literal);
  assert(
    blocoCancel.indexOf(literal) < blocoCancel.indexOf('cancelOrder('),
    'o retorno por falha de leitura precisa vir antes do cancelamento',
  );
});
