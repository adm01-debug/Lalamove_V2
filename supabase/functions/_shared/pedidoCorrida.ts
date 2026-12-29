import type { ComplementoCorrida } from './corridaEventos.ts';

/**
 * Leitura do pedido na forma que o barramento precisa (LA-06).
 *
 * `applyOrderStatusUpdate` so carrega `status` do pedido; publicar
 * `corrida.status` exige tambem `lalamove_id` (o id que o Loggi conhece) e o
 * motorista. Este modulo faz a leitura e devolve null quando o pedido sumiu —
 * o mesmo caso que ja faz o updater ignorar a transicao.
 */

export interface PedidoCorrida {
  corrida_id: string;
  lalamove_id: string | null;
  driver_id: string | null;
  complemento: ComplementoCorrida;
}

/** Ids do contrato `corrida.status` que voltam iguais aos que o Loggi mandou em `corrida.solicitada`. */
const IDS_DO_LOGGI = [
  'loggi_corrida_id', 'champions_pedido_id', 'loggi_coleta_id', 'loggi_entrega_id', 'supply_pedido_compra_id', 'champions_devolucao_id',
] as const;

/** Monta so o que existe: o contrato recusa campo vazio. Telefone do motorista nunca entra. */
export function complementoDaCorrida(
  pedido: { driver_name?: string | null; driver_plate?: string | null; total_cost?: number | string | null } | null,
  idsDoLoggi: unknown,
): ComplementoCorrida {
  const ids: Record<string, string> = {};
  const origem = (idsDoLoggi ?? {}) as Record<string, unknown>;
  for (const chave of IDS_DO_LOGGI) if (typeof origem[chave] === 'string' && origem[chave] !== '') ids[chave] = origem[chave] as string;
  const custo = Number(pedido?.total_cost ?? NaN);
  const nome = pedido?.driver_name?.trim().split(/\s+/)[0];
  const placa = pedido?.driver_plate?.trim();
  return { ids, ...(Number.isFinite(custo) && custo > 0 && { custo }), ...(nome && { motorista_primeiro_nome: nome }), ...(placa && { veiculo_placa: placa }) };
}

// Formato, nao classe: as duas edges carregam versoes diferentes do client.
type Cliente = { from: (tabela: string) => any };

/**
 * Devolve `corrida_id` mesmo quando a leitura falha (o chamador ja tem o id):
 * assim o evento nunca sai sem `ids`, que e obrigatorio na malha.
 */
export async function lerPedidoCorrida(
  supabase: Cliente,
  corridaId: string,
): Promise<PedidoCorrida | null> {
  const { data, error } = await supabase
    .from('lalamove_orders')
    .select('id, lalamove_id, driver_id, driver_name, driver_plate, total_cost')
    .eq('id', corridaId)
    .maybeSingle();
  if (error || !data) return null;
  const linha = data as {
    id?: string; lalamove_id?: string | null; driver_id?: string | null;
    driver_name?: string | null; driver_plate?: string | null; total_cost?: number | string | null;
  };
  // Corrida criada a mao nao tem linha aqui: o aviso sai sem os ids do Loggi.
  const { data: pedidoDoLoggi } = await supabase.from('corridas_solicitadas').select('ids').eq('id', corridaId).maybeSingle();
  return {
    corrida_id: linha.id ?? corridaId,
    lalamove_id: linha.lalamove_id ?? null,
    driver_id: linha.driver_id ?? null,
    complemento: complementoDaCorrida(linha, (pedidoDoLoggi as { ids?: unknown } | null)?.ids),
  };
}