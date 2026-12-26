/**
 * O que fazer quando uma escrita do webhook falha.
 *
 * Responder 500 faz a Lalamove reenviar, e a linha de `webhook_events` com
 * `processed=false` e reprocessada (`decideDelivery` = legacy-retry). Isso so
 * serve quando o passo e idempotente e nenhum aviso saiu ainda.
 */
import { erroTransitorio, type ErroDeBanco, repetirSeTransitorio } from '../_shared/dbError.ts';
import { logger } from '../_shared/logger.ts';

type Resultado = { error?: ErroDeBanco };

/** So registra: reenviar o evento nao refaz este passo ou duplicaria o efeito. */
export function registrarFalha(oQue: string, { error }: Resultado): void {
  if (error) logger.error(`[Webhook] Falha ao gravar ${oQue}: ${error.message}`);
}

/** Passo repetivel: falha passageira lanca (500); falha permanente so e registrada. */
export function exigirGravacao(oQue: string, resultado: Resultado): void {
  registrarFalha(oQue, resultado);
  if (erroTransitorio(resultado.error)) throw new Error(`gravacao pendente: ${oQue}`);
}

/**
 * Leitura que decide se o evento tem pedido: falha passageira nao pode virar
 * "nao encontrado". Posicao e a excecao, porque a proxima substitui a perdida.
 */
export function exigirLeitura(oQue: string, { error }: Resultado, eventType: string): void {
  if (!erroTransitorio(error)) return;
  if (eventType !== 'DRIVER_LOCATION_UPDATED') throw new Error(`leitura pendente: ${oQue}`);
  logger.error(`[Webhook] Posicao descartada, falha ao ler ${oQue}`);
}

/** Tipos que regravam os mesmos campos: um posterior ja processado envelhece o reenvio. */
const SUPERADO_POR: Record<string, string[]> = {
  DRIVER_ASSIGNED: ['DRIVER_ASSIGNED', 'DRIVER_CHANGED'],
  DRIVER_CHANGED: ['DRIVER_ASSIGNED', 'DRIVER_CHANGED'],
  ORDER_EDITED: ['ORDER_EDITED'],
  ORDER_AMOUNT_CHANGED: ['ORDER_AMOUNT_CHANGED', 'ORDER_EDITED'],
};

/**
 * Reenvio que chega depois de um evento mais novo do mesmo pedido desfaria o que
 * ele gravou (ex.: devolveria o motorista substituido, e o avisaria).
 */
export async function reenvioSuperado(
  // deno-lint-ignore no-explicit-any
  supabase: any,
  eventType: string,
  lalamoveOrderId: string | null,
  recebidoEm: string | undefined,
): Promise<boolean> {
  const tipos = SUPERADO_POR[eventType];
  if (!tipos || !lalamoveOrderId || !recebidoEm) return false;
  const resposta = await supabase.from('webhook_events')
    .select('id')
    .eq('lalamove_order_id', lalamoveOrderId)
    .in('event_type', tipos)
    .eq('processed', true)
    .gt('received_at', recebidoEm)
    .limit(1);
  exigirLeitura('eventos posteriores', resposta, eventType);
  return (resposta.data?.length ?? 0) > 0;
}

/**
 * Os efeitos do evento ja sairam: falha aqui nao pode virar 500, senao o reenvio
 * os repete. Insiste na marcacao e, se nao der, deixa o registro no log.
 */
export async function marcarProcessado(
  // deno-lint-ignore no-explicit-any
  supabase: any,
  webhookId: string,
  esperaMs?: number,
): Promise<boolean> {
  const { error } = await repetirSeTransitorio<{ error: ErroDeBanco }>(
    () => supabase.from('webhook_events')
      .update({ processed: true, processed_at: new Date().toISOString() })
      .eq('id', webhookId),
    esperaMs,
  );
  if (error) logger.error(`[Webhook] Evento ${webhookId} processado mas nao marcado: ${error.message}`);
  return !error;
}
