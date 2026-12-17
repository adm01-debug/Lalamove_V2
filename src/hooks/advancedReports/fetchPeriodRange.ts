import { supabase } from '@/integrations/supabase/client';
import { MAX_PAGES, ORDER_SELECT, PAGE_SIZE, type OrderRow } from './tipos';

/**
 * Etapa 217: busca o periodo inteiro, paginando de 1000 em 1000.
 *
 * Antes, a consulta ia sem `.range()` e o PostgREST cortava no teto `db.max-rows`
 * (1000 no padrao do Supabase) sem aviso: painel e exportacao descreviam so uma fatia
 * do periodo — e a fatia mudava entre recargas por nao haver ordenacao definida.
 */
export async function fetchPeriodRange(startISO: string, endISO: string): Promise<OrderRow[]> {
  const todas: OrderRow[] = [];
  for (let pagina = 0; pagina < MAX_PAGES; pagina++) {
    const from = pagina * PAGE_SIZE;
    const { data, error } = await supabase
      .from('lalamove_orders')
      .select(ORDER_SELECT)
      .gte('created_at', startISO)
      .lte('created_at', endISO)
      .order('created_at', { ascending: false })
      .order('id', { ascending: true })
      .range(from, from + PAGE_SIZE - 1);
    if (error) throw error;
    const lote = (data as unknown as OrderRow[]) ?? [];
    todas.push(...lote);
    if (lote.length < PAGE_SIZE) return todas;
  }
  // Chegou ao teto de lotes com a ultima pagina cheia: ainda ha linhas no periodo.
  // Devolver a fatia em silencio faria o painel (e o export) mentir sobre o total.
  const limite = MAX_PAGES * PAGE_SIZE;
  throw new Error(
    `O periodo tem mais de ${limite.toLocaleString('pt-BR')} pedidos e nao pode ser carregado ` +
      'de uma vez. Reduza o periodo e tente novamente.',
  );
}
