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
  /** E284: `corrida.solicitada` de onde a corrida veio; null quando nasceu na tela. */
  pedido_origem_id: string | null;
  /** E284: primeiro nome e placa, so para corrida pedida por outro sistema. */
  motorista_primeiro_nome: string | null;
  veiculo_placa: string | null;
}

// Formato, nao classe: as duas edges carregam versoes diferentes do client.
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- formato externo das duas edges
type Cliente = { from: (tabela: string) => any; rpc: (nome: string, args: Record<string, unknown>) => PromiseLike<{ data: unknown; error: { code?: string; message: string } | null }> };

/**
 * Nome e placa vem da RPC `promo_corrida_do_loggi_motorista` (SECURITY
 * DEFINER): o operador nao le `drivers` pelo grant, e o que a portaria
 * precisa aqui e so o primeiro nome e a placa, nunca o telefone.
 */
async function lerOrigemEMotorista(supabase: Cliente, corridaId: string) {
  const vazio = { pedido_origem_id: null, motorista_primeiro_nome: null, veiculo_placa: null };
  const { data, error } = await supabase.rpc('promo_corrida_do_loggi_motorista', { p_lalamove_order_id: corridaId });
  if (error || !data || typeof data !== 'object') return vazio;
  const d = data as Record<string, unknown>;
  return {
    pedido_origem_id: typeof d.loggi_corrida_id === 'string' ? d.loggi_corrida_id : null,
    motorista_primeiro_nome: typeof d.motorista_primeiro_nome === 'string' ? d.motorista_primeiro_nome : null,
    veiculo_placa: typeof d.veiculo_placa === 'string' ? d.veiculo_placa : null,
  };
}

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
  const origem = await lerOrigemEMotorista(supabase, linha.id ?? corridaId);
  return {
    corrida_id: linha.id ?? corridaId,
    lalamove_id: linha.lalamove_id ?? null,
    driver_id: linha.driver_id ?? null,
    ...origem,
  };
}