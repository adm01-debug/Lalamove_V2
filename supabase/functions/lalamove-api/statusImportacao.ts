/**
 * Status que a importacao (`fetch-order`) pode gravar no pedido.
 *
 * Fica fora de `index.ts` porque `serve()` roda no import e impediria o teste.
 */
import { decideTransition, mapLalamoveStatus } from "../_shared/orderStatus.ts";

type ImportLogger = { log: (msg: string) => void; error: (msg: string, ...args: unknown[]) => void };

/** `null` = deixar a coluna fora do upsert (pedido novo cai no DEFAULT 'PENDING'). */
export async function statusDaImportacao(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: any,
  logger: ImportLogger,
  lalamoveId: string,
  statusCru: unknown,
): Promise<string | null> {
  const novo = mapLalamoveStatus(statusCru);
  if (!novo) return null;

  const { data: atual, error } = await supabase
    .from('lalamove_orders')
    .select('status')
    .eq('lalamove_id', lalamoveId)
    .maybeSingle();
  // Sem saber o status atual, gravar poderia regredir ou reabrir o pedido.
  if (error) {
    logger.error('[Import] Falha ao ler o status atual; status nao gravado:', error);
    return null;
  }

  const decisao = decideTransition((atual?.status as string | null) ?? null, novo);
  if (!decisao.apply) {
    logger.log(`[Import] Transicao ignorada (${decisao.reason}): ${atual?.status} -> ${novo}`);
    return null;
  }
  return novo;
}
