/**
 * Regras puras do importador do histórico (`bulk-import` → `source='uapi_import'`).
 *
 * O plano de integração (§4.4/4.5) pede três coisas que o importador não fazia:
 * parar de depender de `maxPages` fixo para percorrer ~7.740 pedidos, guardar o
 * cursor para o próximo ciclo continuar de onde parou, e traduzir
 * `order_vehicle_id` para o `service_type` que os relatórios usam. Aqui ficam
 * as regras sem rede, testáveis.
 */

/**
 * `order_vehicle_id` da UAPI → `service_type` interno.
 *
 * LalaPro/LalaGo/Van/Carreto não têm id confirmado em `city_info`; ficam de fora
 * de propósito — id inventado gravaria o veículo errado no relatório. O que não
 * estiver aqui cai em `null` e o pedido é gravado sem tipo, com o nome bruto do
 * veículo preservado em `metadata.vehicle_name` para a lacuna ser visível.
 */
export const VEHICLE_ID_PARA_SERVICE_TYPE: Record<string, string> = {
  '120767': 'carro',
  '121120': 'carro_hatch',
  '666': 'utilitario',
};

/** Normaliza o id (a UAPI alterna número e string entre endpoints). */
export function serviceTypeDoVeiculo(
  vehicleId: number | string | null | undefined,
): string | null {
  if (vehicleId === null || vehicleId === undefined) return null;
  const chave = String(vehicleId).trim();
  if (!chave) return null;
  return VEHICLE_ID_PARA_SERVICE_TYPE[chave] ?? null;
}

/** Teto de páginas quando o chamador não define `maxPages`. */
export const MAX_PAGES_PADRAO = 400;
/** Piso que o plano cita para caber os ~7.740 pedidos em páginas de 20. */
export const MAX_PAGES_MINIMO = 390;

export interface ProgressoImportacao {
  lastId: string;
  totalImported: number;
  totalUpdated: number;
  totalPages: number;
  /** true quando a UAPI disse `is_end` — o histórico acabou. */
  concluido: boolean;
  atualizadoEm: string;
}

/** Lê o cursor guardado em `lalamove_uapi_sessions.cursor_import`. */
export function lerCursor(bruto: unknown): ProgressoImportacao | null {
  if (!bruto || typeof bruto !== 'object') return null;
  const c = bruto as Record<string, unknown>;
  const lastId = typeof c.last_id === 'string' ? c.last_id : '';
  if (!lastId && c.concluido !== true) return null;
  return {
    lastId,
    totalImported: Number(c.total_imported ?? 0) || 0,
    totalUpdated: Number(c.total_updated ?? 0) || 0,
    totalPages: Number(c.total_pages ?? 0) || 0,
    concluido: c.concluido === true,
    atualizadoEm: typeof c.atualizado_em === 'string' ? c.atualizado_em : '',
  };
}

/**
 * Decide onde o ciclo começa. Concluído = reimportação a partir do início
 * (o upsert não duplica e serve para reconferir o que já está gravado).
 */
export function iniciarCiclo(cursor: ProgressoImportacao | null): {
  lastId: string;
  reimportacaoCompleta: boolean;
} {
  if (!cursor || cursor.concluido) return { lastId: '', reimportacaoCompleta: !!cursor };
  return { lastId: cursor.lastId, reimportacaoCompleta: false };
}

/** Monta o registro que fica em `lalamove_uapi_sessions.cursor_import`. */
export function montarCursor(input: {
  lastId: string;
  totalImported: number;
  totalUpdated: number;
  totalPages: number;
  concluido: boolean;
  agora?: Date;
}): Record<string, unknown> {
  return {
    last_id: input.lastId,
    total_imported: input.totalImported,
    total_updated: input.totalUpdated,
    total_pages: input.totalPages,
    concluido: input.concluido,
    atualizado_em: (input.agora ?? new Date()).toISOString(),
  };
}

/**
 * A UAPI pagina por `last_id` e sinaliza fim com `is_end`. Repetir o mesmo
 * `last_id` significaria laço infinito consumindo cota — por isso o cursor
 * novo só vale quando muda de fato.
 */
export function proximoCursor(
  lastIdAtual: string,
  resposta: { is_end?: number | string | null; last_id?: string | null },
): { continuar: boolean; proximoLastId: string } {
  const fim = String(resposta.is_end ?? '0') === '1';
  if (fim) return { continuar: false, proximoLastId: lastIdAtual };
  const novo = typeof resposta.last_id === 'string' ? resposta.last_id : '';
  if (!novo || novo === lastIdAtual) return { continuar: false, proximoLastId: lastIdAtual };
  return { continuar: true, proximoLastId: novo };
}
