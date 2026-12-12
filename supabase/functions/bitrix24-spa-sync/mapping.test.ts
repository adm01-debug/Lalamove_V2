// Testes da logica pura do `bitrix24-spa-sync` (AI-1.7/B21).
//
// O que se protege aqui: o card do SPA 1690 receber o pedido certo, no stage
// certo, uma vez por pedido. Errar o stage devolve o pedido concluido para
// "em processo"; errar a decisao recria o item a cada evento da Lalamove.

import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  CAMPO_SPA,
  decidirSync,
  erroDaResposta,
  extrairIdDoComentario,
  extrairSpaId,
  montarCamposItem,
  montarStageId,
  resolverStage,
  SPA_CATEGORY_ID,
  SPA_ENTITY_TYPE_ID,
} from "./mapping.ts";

Deno.test("montarStageId usa o formato DT<entityType>_<category>:<CHAVE>", () => {
  assertEquals(montarStageId(SPA_CATEGORY_ID, "IN_PROCESS"), "DT1690_730:IN_PROCESS");
  assertEquals(montarStageId(1406, "WON"), "DT1690_1406:WON");
  assertEquals(SPA_ENTITY_TYPE_ID, 1690);
});

Deno.test("resolverStage traduz status terminal para WON/LOSE", () => {
  assertEquals(resolverStage("COMPLETED", [], 730), "DT1690_730:WON");
  assertEquals(resolverStage("CANCELLED", [], 730), "DT1690_730:LOSE");
  assertEquals(resolverStage("REJECTED", [], 730), "DT1690_730:LOSE");
  assertEquals(resolverStage("EXPIRED", [], 730), "DT1690_730:LOSE");
});

Deno.test("resolverStage mantem o pedido em IN_PROCESS enquanto esta na rua", () => {
  for (const status of ["PENDING", "MATCHED", "ON_GOING", "PICKED_UP"]) {
    assertEquals(resolverStage(status, [], 730), "DT1690_730:IN_PROCESS", status);
  }
});

Deno.test("resolverStage cai em IN_PROCESS para status desconhecido", () => {
  // Status desconhecido NAO pode virar NEW: NEW significa "lead sem cotacao" e
  // reabriria o card para uma etapa que ja foi vencida.
  assertEquals(resolverStage("ALGO_NOVO", [], 730), "DT1690_730:IN_PROCESS");
  assertEquals(resolverStage("", [], 730), "DT1690_730:IN_PROCESS");
});

Deno.test("resolverStage respeita o mapeamento configurado no banco", () => {
  const mapeamentos = [
    { lalamove_status: "COMPLETED", bitrix_stage_id: "DT1690_730:WON" },
    { lalamove_status: "ON_GOING", bitrix_stage_id: "DT1690_730:PREPARATION" },
  ];
  assertEquals(resolverStage("ON_GOING", mapeamentos, 730), "DT1690_730:PREPARATION");
  assertEquals(resolverStage("completed", mapeamentos, 730), "DT1690_730:WON");
});

Deno.test("montarCamposItem preenche os campos do mapa 7.3 e descarta vazio", () => {
  const campos = montarCamposItem({
    lalamove_id: "LM-123",
    status: "ON_GOING",
    quotation_id: "Q-9",
    pickup_address: "Rua A, 1",
    delivery_address: "Rua B, 2",
    pickup_contact_phone: "+5511888888888",
    customer_name: "Maria",
    customer_phone: "+5511999999999",
    total_cost: 42.5,
    distance_meters: 7300,
    duration_minutes: 30,
    service_type: "LALAGO",
    stop_coleta: "1234567890123456789",
    stop_entrega: "9876543210987654321",
  });

  assertEquals(campos[CAMPO_SPA.orderId], "LM-123");
  assertEquals(campos[CAMPO_SPA.quotationId], "Q-9");
  assertEquals(campos[CAMPO_SPA.valorTotal], 42.5);
  assertEquals(campos[CAMPO_SPA.distancia], 7300);
  assertEquals(campos[CAMPO_SPA.duracao], 30);
  assertEquals(campos[CAMPO_SPA.veiculo], "LALAGO");
  assertEquals(campos[CAMPO_SPA.stopColeta], "1234567890123456789");
  assertEquals(campos[CAMPO_SPA.stopEntrega], "9876543210987654321");
  assertEquals(campos[CAMPO_SPA.enderecoColeta], "Rua A, 1");
  assertEquals(campos[CAMPO_SPA.telefoneColeta], "+5511888888888");
  assertEquals(campos[CAMPO_SPA.nomeDestinatario], "Maria");
  assertEquals(campos[CAMPO_SPA.entregue], false);
  // Campo vazio/ausente nao entra: mandar "" apagaria o que o operador digitou.
  assertEquals(CAMPO_SPA.taxas in campos, false);
  assertEquals(CAMPO_SPA.temPod in campos, false);
});

Deno.test("montarCamposItem marca entregue apenas em COMPLETED", () => {
  assertEquals(montarCamposItem({ status: "COMPLETED" })[CAMPO_SPA.entregue], true);
  assertEquals(montarCamposItem({ status: "CANCELLED" })[CAMPO_SPA.entregue], false);
  assertEquals(CAMPO_SPA.entregue in montarCamposItem({ lalamove_id: "LM-1" }), false);
});

Deno.test("decidirSync cria quando o pedido ainda nao tem spa_id", () => {
  assertEquals(decidirSync(null, null, "DT1690_730:IN_PROCESS").acao, "criar");
  assertEquals(decidirSync(undefined, { spa_id: null }, "DT1690_730:IN_PROCESS").acao, "criar");
});

Deno.test("decidirSync atualiza quando o spa_id ja existe", () => {
  const decisao = decidirSync(555, { spa_id: 555, last_stage: "DT1690_730:NEW", sync_status: "success" }, "DT1690_730:IN_PROCESS");
  assertEquals(decisao.acao, "atualizar");
});

Deno.test("decidirSync pula quando o item ja esta no stage de destino", () => {
  const decisao = decidirSync(555, { spa_id: 555, last_stage: "DT1690_730:WON", sync_status: "success" }, "DT1690_730:WON");
  assertEquals(decisao.acao, "pular");
});

Deno.test("decidirSync nao pula quando a ultima sincronizacao falhou", () => {
  const decisao = decidirSync(555, { spa_id: 555, last_stage: "DT1690_730:WON", sync_status: "error" }, "DT1690_730:WON");
  assertEquals(decisao.acao, "atualizar");
});

Deno.test("extrairIdDoComentario le result numerico de crm.timeline.comment.add", () => {
  // Bitrix devolve o id do comentario direto em `result` (nao em result.item.id
  // como crm.item.add). Etapa 118 grava esse id em bitrix24_activities.activity_id.
  assertEquals(extrairIdDoComentario({ result: 4512 }), 4512);
  assertEquals(extrairIdDoComentario({ result: "4512" }), 4512);
  assertEquals(extrairIdDoComentario({ result: 0 }), null);
  assertEquals(extrairIdDoComentario({ result: null }), null);
  assertEquals(extrairIdDoComentario({ result: { item: { id: 7 } } }), null);
  assertEquals(extrairIdDoComentario(null), null);
});

Deno.test("extrairSpaId le result.item.id", () => {
  assertEquals(extrairSpaId({ result: { item: { id: 258 } } }), 258);
  assertEquals(extrairSpaId({ result: { item: { id: "258" } } }), 258);
  assertEquals(extrairSpaId({ result: { item: {} } }), null);
  assertEquals(extrairSpaId({ result: {} }), null);
  assertEquals(extrairSpaId(null), null);
});

Deno.test("erroDaResposta le a recusa que vem em HTTP 200", () => {
  assertEquals(erroDaResposta({ error: "ERROR_CORE", error_description: "Field not found" }), "Field not found");
  assertEquals(erroDaResposta({ error: "insufficient_scope" }), "insufficient_scope");
  assertEquals(erroDaResposta({ result: { item: { id: 1 } } }), null);
  assertEquals(erroDaResposta(undefined), null);
});

Deno.test("montarCamposItem le priority_fee como taxas e duration_minutes como duracao", () => {
  // Nomes de coluna reais de `lalamove_orders`: a edge nao inventa campo que o
  // banco nao tem (duration_seconds/referencia nao existem).
  const campos = montarCamposItem({ priority_fee: 7.9, duration_minutes: 45 });
  assertEquals(campos[CAMPO_SPA.taxas], 7.9);
  assertEquals(campos[CAMPO_SPA.duracao], 45);
});

Deno.test("montarCamposItem usa vehicle_type quando o pedido nao tem service_type", () => {
  assertEquals(montarCamposItem({ vehicle_type: "MOTORCYCLE" })[CAMPO_SPA.veiculo], "MOTORCYCLE");
});

Deno.test("montarCamposItem leva pod_received para a flag temPod", () => {
  assertEquals(montarCamposItem({ pod_received: true })[CAMPO_SPA.temPod], true);
  assertEquals(montarCamposItem({ pod_received: false })[CAMPO_SPA.temPod], false);
  assertEquals(CAMPO_SPA.temPod in montarCamposItem({}), false);
});
