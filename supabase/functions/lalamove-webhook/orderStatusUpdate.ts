/**
 * Escrita de status do pedido a partir de webhook (etapas 060 e 093).
 *
 * Vive fora de `index.ts` para poder ser testada sem rede: o corpo e o mesmo
 * codigo que antes estava dentro de `index.ts`, apenas parametrizado com
 * `supabase`, `logger` e o tipo do evento.
 */
import { decideTransition, TERMINAL } from '../_shared/orderStatus.ts';
import { publicarTransicao } from '../_shared/corridaEventos.ts';
import { lerPedidoCorrida } from '../_shared/pedidoCorrida.ts';
import { erroTransitorio } from '../_shared/dbError.ts';
import { registrarFalha } from './gravacao.ts';

type OrderStatusRecord = { status: string };

/**
 * LA-06 / RB-090: manda a transicao real para o barramento (`corrida.status`).
 * Falha aqui nunca derruba o webhook: perder a entrega e pior que perder o aviso.
 */
async function avisarMalha(
  supabase: any,
  logger: OrderStatusUpdaterDeps['logger'],
  orderUuid: string,
  de: string | null,
  para: string,
  motivo: string | null,
) {
  try {
    const pedido = await lerPedidoCorrida(supabase, orderUuid);
    const r = await publicarTransicao(supabase, {
      corrida_id: pedido?.corrida_id ?? orderUuid,
      lalamove_id: pedido?.lalamove_id ?? null,
      motorista_id: pedido?.driver_id ?? null,
      pedido_origem_id: pedido?.pedido_origem_id ?? null,
      motorista_primeiro_nome: pedido?.motorista_primeiro_nome ?? null,
      veiculo_placa: pedido?.veiculo_placa ?? null,
      atualizado_em: new Date().toISOString(),
      de,
      para,
      motivo,
    });
    if (r.falhas > 0) logger.error(`[Webhook] corrida.status ${de} -> ${para} nao publicado: ${r.erro}`);
  } catch (error) {
    logger.error('[Webhook] Falha ao avisar a malha:', error);
  }
}

/**
 * Grava status e historico na mesma transacao (RPC): se o historico falhar, o
 * status volta junto e o erro sobe como falha do status. Enquanto a migration
 * nao estiver aplicada (PGRST202), grava em duas chamadas, como antes.
 */
async function gravarTransicao(
  supabase: any,
  orderUuid: string,
  oldStatus: string,
  newStatus: string,
  changeReason: string,
  metadata: Record<string, unknown>,
): Promise<{ applied: boolean; error: { code?: string; message: string } | null }> {
  // QA-126: `lalamove_status` guarda o status CRU da Lalamove e ficava sempre
  // NULL porque o metadata so ia para o historico. Sem isto a coluna nao
  // serve a mapeamentos (bitrix24_stage_mappings) nem a relatorios.
  const cru = typeof metadata.lalamove_status === 'string' && metadata.lalamove_status.length > 0
    ? metadata.lalamove_status
    : null;

  const { data, error } = await supabase.rpc('aplicar_transicao_status_pedido', {
    p_order_id: orderUuid,
    p_status_esperado: oldStatus,
    p_novo_status: newStatus,
    p_lalamove_status: cru,
    p_change_reason: changeReason,
    p_metadata: metadata,
  });
  if (error?.code !== 'PGRST202') return { applied: data === true, error };

  const updateData: Record<string, unknown> = { status: newStatus, updated_at: new Date().toISOString() };
  if (cru) updateData.lalamove_status = cru;
  if (newStatus === 'COMPLETED') updateData.actual_delivery = new Date().toISOString();

  // UPDATE condicional: duas entregas concorrentes do mesmo pedido nao se
  // sobrescrevem (a segunda nao casa com o status que ela leu). O filtro so
  // entra quando oldStatus existe: `.eq('status', null)` nunca casaria.
  let updateQuery = supabase.from('lalamove_orders').update(updateData).eq('id', orderUuid);
  if (oldStatus) updateQuery = updateQuery.eq('status', oldStatus);
  const { data: updatedRows, error: updateError } = await updateQuery.select('id');
  if (updateError) return { applied: false, error: updateError };
  if (!updatedRows || updatedRows.length === 0) return { applied: false, error: null };

  // Status ja aplicado: um reenvio cairia em "transicao ignorada" e perderia
  // os efeitos, entao a falha do historico so e registrada.
  registrarFalha('historico', await supabase.from('lalamove_status_history').insert({
    order_id: orderUuid, status: newStatus, old_status: oldStatus,
    change_reason: changeReason, metadata,
  }));
  return { applied: true, error: null };
}

export type OrderStatusUpdaterDeps = {
  supabase: any;
  logger: { log: (msg: string) => void; error: (msg: string, ...args: unknown[]) => void };
  eventType: string;
};

export async function applyOrderStatusUpdate(
  deps: OrderStatusUpdaterDeps,
  orderUuid: string,
  newStatus: string,
  metadata?: Record<string, unknown>,
): Promise<{ oldStatus: string | null; applied: boolean }> {
  const { supabase, logger, eventType } = deps;
  // Etapa 068: o chamador precisa saber o status ANTERIOR para so pagar o efeito
  // colateral (contar entrega) na transicao real, e nao a cada evento repetido.
  const naoAplicado = (oldStatus: string | null = null) => ({ oldStatus, applied: false });
  // Etapa 093: 'MATCHED' e o unico status interno fora do vocabulario da
  // Lalamove. `RANK` o posiciona junto de 'PENDING' para que um PENDING ->
  // MATCHED valha como avanco, e por isso `decideTransition` o leria como
  // REGRESSAO a partir de ON_GOING/PICKED_UP ? justamente o caso da troca de
  // motorista (etapa 223). Enquanto o pedido nao chegou a ser coletado a
  // atribuicao apenas troca o motorista: grava o historico e sai.
  if (newStatus === 'MATCHED') {
    const { data: current, error: readError } = await supabase
      .from('lalamove_orders').select('status').eq('id', orderUuid).maybeSingle();
    if (erroTransitorio(readError)) throw new Error(`status atual do pedido ${orderUuid} nao lido`);
    if (readError || !current) {
      logger.error(`[Webhook] Pedido ${orderUuid} nao encontrado; atribuicao ignorada`);
      return naoAplicado();
    }
    const atual = (current as OrderStatusRecord).status;
    if (TERMINAL.has(atual)) {
      logger.log(`[Webhook] Atribuicao ignorada (pedido em ${atual})`);
      registrarFalha('historico', await supabase.from('lalamove_status_history').insert({
        order_id: orderUuid, status: atual, old_status: atual,
        change_reason: `Webhook: ${eventType} (ignorado: pedido em ${atual})`,
        metadata: { ...(metadata || {}), ignored: true, target_status: newStatus },
      }));
      return naoAplicado(atual);
    }
    if (atual === 'MATCHED' || atual === 'ON_GOING' || atual === 'PICKED_UP') {
      registrarFalha('historico', await supabase.from('lalamove_status_history').insert({
        order_id: orderUuid, status: atual, old_status: atual,
        change_reason: `Webhook: ${eventType} (motorista trocado)`,
        metadata: { ...(metadata || {}), target_status: newStatus },
      }));
      return naoAplicado(atual);
    }
  }
      const { data: currentOrder, error: currentError } = await supabase
        .from('lalamove_orders').select('status').eq('id', orderUuid).maybeSingle();
      // Etapa 093: pedido apagado/inexistente nao pode cair em `oldStatus = null`
      // e ser recriado implicitamente pelo UPDATE abaixo.
      if (erroTransitorio(currentError)) throw new Error(`status atual do pedido ${orderUuid} nao lido`);
      if (currentError || !currentOrder) {
        logger.error(`[Webhook] Pedido ${orderUuid} nao encontrado; transicao para ${newStatus} ignorada`);
        return naoAplicado();
      }
      
      const oldStatus = (currentOrder as OrderStatusRecord).status;

      // Etapa 060 (C-016): sem guarda, um evento atrasado reabria pedido terminal
      // (entregue/cancelado voltava a 'ON_GOING'). A regra fica em
      // _shared/orderStatus.ts para o lalamove-api usar a mesma.
      const previousStatus = (metadata?.previous_status ?? null) as string | null;
      const decisao = decideTransition(oldStatus, newStatus, previousStatus);
      if (!decisao.apply) {
        logger.log(`[Webhook] Transicao ignorada (${decisao.reason}): ${oldStatus} -> ${newStatus}`);
        registrarFalha('historico', await supabase.from('lalamove_status_history').insert({
          order_id: orderUuid, status: oldStatus ?? newStatus, old_status: oldStatus,
          change_reason: `Webhook: ${eventType} (ignorado: ${decisao.reason}; pedido em ${newStatus})`,
          metadata: { ...(metadata || {}), ignored: true, target_status: newStatus },
        }));
        return naoAplicado(oldStatus);
      }

      const { applied, error: updateError } = await gravarTransicao(
        supabase, orderUuid, oldStatus, newStatus, `Webhook: ${eventType}`, metadata || {},
      );
      if (updateError) {
        // 22P02 = valor fora do enum; 23P01/23505 nao se aplicam aqui. Qualquer
        // erro aqui antes era silencioso e o historico mentia.
        logger.error(`[Webhook] Falha ao gravar status ${oldStatus} -> ${newStatus}:`, updateError);
        registrarFalha('auditoria de status', await supabase.from('webhook_events').insert({
          event_type: 'STATUS_UPDATE_FAILED',
          lalamove_order_id: null,
          raw_payload: { orderUuid, from: oldStatus, to: newStatus, code: updateError.code, message: updateError.message },
          processed: true,
          error_message: updateError.message,
        }));
        // Nada foi aplicado: falha passageira vira 500 e o reenvio grava o status
        // e roda os efeitos. Falha permanente (ex.: 22P02) se repetiria igual.
        if (erroTransitorio(updateError)) throw new Error(`status ${oldStatus} -> ${newStatus} nao gravado`);
        return naoAplicado(oldStatus);
      }
      if (!applied) {
        logger.log(`[Webhook] Transicao perdida para concorrente: ${oldStatus} -> ${newStatus}`);
        return naoAplicado(oldStatus);
      }
      // Etapa 61 do plano Google: pedido em estado final encerra o rastreio.
      // Sem isso o job-worker continuava pedindo rota ao geo-gateway (custo
      // Mapbox) para pedido encerrado. O trigger trg_close_tracking_on_order_end
      // cobre o mesmo caso para quem escrever status fora do webhook.
      if (['COMPLETED', 'CANCELLED', 'CANCELED', 'REJECTED', 'EXPIRED'].includes(newStatus)) {
        const { error: endError } = await supabase.rpc('end_order_tracking', {
          p_order_id: orderUuid,
          p_reason: `webhook:${eventType}`,
        });
        if (endError) logger.error('[Webhook] Falha ao encerrar tracking:', endError);
      }
      logger.log(`[Webhook] Order ${orderUuid} status: ${oldStatus} -> ${newStatus}`);
      await avisarMalha(supabase, logger, orderUuid, oldStatus, newStatus, typeof metadata?.cancel_reason === 'string' ? metadata.cancel_reason : null);
      return { oldStatus, applied: true };
}
