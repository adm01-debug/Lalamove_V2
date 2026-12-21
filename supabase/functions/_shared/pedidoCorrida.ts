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
    .select('id, lalamove_id, driver_id')
    .eq('id', corridaId)
    .maybeSingle();
  if (error || !data) return null;
  const linha = data as { id?: string; lalamove_id?: string | null; driver_id?: string | null };
  return {
    corrida_id: linha.id ?? corridaId,
    lalamove_id: linha.lalamove_id ?? null,
    driver_id: linha.driver_id ?? null,
  };
}