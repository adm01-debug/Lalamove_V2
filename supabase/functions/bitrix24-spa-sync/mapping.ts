// Logica pura do `bitrix24-spa-sync` (achado AI-1.7 / B21; fase 6.1 do plano de
// integracao). A tabela `bitrix24_spa_sync` nasceu em 20261122120100 sem nenhum
// codigo que a usasse: a operacao trabalha no SPA 1690 (`crm.item.*`, funil 730)
// e a edge que existia so fala `crm.deal.*`. Este modulo guarda as decisoes que
// precisam de teste sem rede (mapa de campos, stage e quando criar/atualizar),
// deixando `index.ts` apenas com I/O.
//
// Fonte dos codigos de campo: docs/ANALISE_EXAUSTIVA_E_PLANO_INTEGRACAO_2026-11-21.md
// secao 7.3 (mapa confirmado pelo item #258 do SPA). Campo que nao esta la nao
// entra aqui: inventar codigo so faria o Bitrix recusar a chamada inteira.

export const SPA_ENTITY_TYPE_ID = 1690;
export const SPA_CATEGORY_ID = 730;

export const CAMPO_SPA = {
  orderId: "ufCrm276_1758817942",
  quotationId: "ufCrm276_1758655595",
  stopColeta: "ufCrm276_1758654848",
  stopEntrega: "ufCrm276_1758654830",
  valorTotal: "ufCrm276_1758654032",
  taxas: "ufCrm276_1759402004059",
  distancia: "ufCrm276_1759098131243",
  duracao: "ufCrm276_1759098064876",
  veiculo: "ufCrm276_1764346660",
  enderecoColeta: "ufCrm276_1758913732",
  enderecoEntrega: "ufCrm276_1758913724",
  telefoneColeta: "ufCrm276_1758913712",
  telefoneDestinatario: "ufCrm276_1758913684",
  nomeDestinatario: "ufCrm276_1758913742",
  entregue: "ufCrm276_1760014914",
  temPod: "ufCrm276_1760015259",
} as const;

export type ChaveStage = "NEW" | "PREPARATION" | "APPROVAL" | "IN_PROCESS" | "WON" | "LOSE";

/** `stageId` do SPA: `DT<entityTypeId>_<categoryId>:<CHAVE>`. */
export function montarStageId(categoryId: number, chave: ChaveStage): string {
  return `DT${SPA_ENTITY_TYPE_ID}_${categoryId}:${chave}`;
}

/**
 * Status interno do pedido (`order_status`) -> chave de stage do funil 730.
 *
 * Pedido ja nasce dentro do processo (o operador o criou em APPROVAL), entao
 * PENDING/MATCHED/ON_GOING/PICKED_UP ficam todos em IN_PROCESS: mover para
 * PREPARATION devolveria o card para a etapa em que a cotacao ainda nao existe.
 * Terminal COMPLETED vira WON; CANCELLED/REJECTED/EXPIRED viram LOSE.
 */
const CHAVE_POR_STATUS: Readonly<Record<string, ChaveStage>> = {
  PENDING: "IN_PROCESS",
  MATCHED: "IN_PROCESS",
  ON_GOING: "IN_PROCESS",
  PICKED_UP: "IN_PROCESS",
  COMPLETED: "WON",
  CANCELLED: "LOSE",
  REJECTED: "LOSE",
  EXPIRED: "LOSE",
};

export interface MapeamentoStage {
  lalamove_status: string;
  bitrix_stage_id: string;
}

/**
 * Stage de destino. `bitrix24_stage_mappings` tem precedencia quando preenchida
 * (o operador pode remapear sem deploy); o valor dela ja e o `stageId` completo.
 */
export function resolverStage(
  status: string,
  mapeamentos: readonly MapeamentoStage[],
  categoryId: number,
): string {
  const chave = String(status ?? "").trim().toUpperCase();
  const mapeado = mapeamentos.find((m) => m.lalamove_status === chave);
  if (mapeado?.bitrix_stage_id) return mapeado.bitrix_stage_id;
  return montarStageId(categoryId, CHAVE_POR_STATUS[chave] ?? "IN_PROCESS");
}

/**
 * Campos que alimentam o card do SPA. Os nomes sao os de `lalamove_orders`
 * (e `lalamove_stops`), nao os do Bitrix: quem monta o payload e o `index.ts`,
 * que ja leu a linha do banco.
 */
export interface PedidoParaSpa {
  lalamove_id?: string | null;
  status?: string | null;
  quotation_id?: string | null;
  pickup_address?: string | null;
  delivery_address?: string | null;
  pickup_contact_phone?: string | null;
  customer_name?: string | null;
  customer_phone?: string | null;
  total_cost?: number | string | null;
  priority_fee?: number | null;
  distance_meters?: number | null;
  duration_minutes?: number | null;
  service_type?: string | null;
  vehicle_type?: string | null;
  pod_received?: boolean | null;
  /** `stop_id` (19 digitos da cotacao) das paradas, lidos de `lalamove_stops`. */
  stop_coleta?: string | null;
  stop_entrega?: string | null;
}

export type CamposItem = Record<string, unknown>;

function preenchido(valor: unknown): boolean {
  return valor !== undefined && valor !== null && String(valor).trim() !== "";
}

/**
 * Monta `fields` do `crm.item.add`/`crm.item.update`.
 *
 * Regra: campo vazio NAO entra. Os campos de endereco/telefone sao digitados
 * pelo operador; mandar string vazia apagaria o que ele escreveu.
 */
export function montarCamposItem(pedido: PedidoParaSpa): CamposItem {
  const campos: CamposItem = {};
  const por = (chave: string, valor: unknown) => {
    if (preenchido(valor)) campos[chave] = valor;
  };

  por(CAMPO_SPA.orderId, pedido.lalamove_id);
  por(CAMPO_SPA.quotationId, pedido.quotation_id);
  por(CAMPO_SPA.stopColeta, pedido.stop_coleta);
  por(CAMPO_SPA.stopEntrega, pedido.stop_entrega);
  por(CAMPO_SPA.valorTotal, pedido.total_cost);
  por(CAMPO_SPA.taxas, pedido.priority_fee);
  por(CAMPO_SPA.distancia, pedido.distance_meters);
  por(CAMPO_SPA.duracao, pedido.duration_minutes);
  por(CAMPO_SPA.veiculo, pedido.service_type ?? pedido.vehicle_type);
  por(CAMPO_SPA.enderecoColeta, pedido.pickup_address);
  por(CAMPO_SPA.enderecoEntrega, pedido.delivery_address);
  por(CAMPO_SPA.telefoneColeta, pedido.pickup_contact_phone);
  por(CAMPO_SPA.nomeDestinatario, pedido.customer_name);
  por(CAMPO_SPA.telefoneDestinatario, pedido.customer_phone);

  // Flags: boolean sempre vale a pena gravar (a automacao do operador le
  // `entregue`/`temPod` para liberar POP/POD).
  if (preenchido(pedido.status)) {
    campos[CAMPO_SPA.entregue] = String(pedido.status).toUpperCase() === "COMPLETED";
  }
  if (typeof pedido.pod_received === "boolean") {
    campos[CAMPO_SPA.temPod] = pedido.pod_received;
  }

  return campos;
}

export type AcaoSync = "criar" | "atualizar" | "pular";

export interface RegistroSpaSync {
  spa_id?: number | null;
  last_stage?: string | null;
  sync_status?: string | null;
}

export interface DecisaoSync {
  acao: AcaoSync;
  motivo: string;
}

/**
 * Decide criar (sem `spa_id` conhecido) ou atualizar. Pula so quando o item ja
 * esta no stage de destino com a ultima sincronizacao bem-sucedida: repetir
 * `crm.item.update` a cada job gastaria cota do portal sem mudar nada.
 */
export function decidirSync(
  spaIdDoPedido: number | null | undefined,
  registro: RegistroSpaSync | null | undefined,
  stageDestino: string,
): DecisaoSync {
  const spaId = registro?.spa_id ?? spaIdDoPedido ?? null;
  if (!spaId) return { acao: "criar", motivo: "sem spa_id: item ainda nao existe no SPA" };
  if (
    registro?.sync_status === "success" &&
    registro.last_stage === stageDestino
  ) {
    return { acao: "pular", motivo: "item ja esta no stage de destino" };
  }
  return { acao: "atualizar", motivo: "spa_id conhecido" };
}

/** Id do item na resposta de `crm.item.add` (`result.item.id`), ou null. */
export function extrairSpaId(resposta: unknown): number | null {
  if (!resposta || typeof resposta !== "object") return null;
  const resultado = (resposta as { result?: unknown }).result;
  if (!resultado || typeof resultado !== "object") return null;
  const item = (resultado as { item?: unknown }).item;
  if (!item || typeof item !== "object") return null;
  const id = (item as { id?: unknown }).id;
  const numero = typeof id === "number" ? id : Number(id);
  return Number.isInteger(numero) && numero > 0 ? numero : null;
}

/**
 * Id do comentario na resposta de `crm.timeline.comment.add` — ali o `result` ja
 * e o id (numero), diferente de `crm.item.add` (etapa 118).
 */
export function extrairIdDoComentario(resposta: unknown): number | null {
  if (!resposta || typeof resposta !== "object") return null;
  const resultado = (resposta as { result?: unknown }).result;
  const numero = typeof resultado === "number" ? resultado : Number(resultado);
  return Number.isInteger(numero) && numero > 0 ? numero : null;
}

/** Erro de negocio do Bitrix volta em HTTP 200 com `error`/`error_description`. */export function erroDaResposta(resposta: unknown): string | null {
  if (!resposta || typeof resposta !== "object") return null;
  const corpo = resposta as { error?: unknown; error_description?: unknown };
  if (typeof corpo.error_description === "string" && corpo.error_description) {
    return corpo.error_description;
  }
  if (typeof corpo.error === "string" && corpo.error) return corpo.error;
  return null;
}