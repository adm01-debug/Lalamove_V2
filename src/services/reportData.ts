import { supabase } from '@/integrations/supabase/client';
import { logger } from '@/utils/logger';

const INCIDENT_SCAN_LIMIT = 5000;

// PostgREST devolve no maximo 1000 linhas por request. Sem paginar, o relatorio
// (e o CSV/JSON/PDF que sai dele) mostrava so o primeiro lote do periodo e
// subcontava total, concluidos, cancelados, taxa no prazo e distribuicoes.
const REPORT_PAGE_SIZE = 1000;
const REPORT_MAX_PAGES = 100;

// So o que `useReportData` soma. `*` pediria tambem os telefones, que a tabela nao
// entrega a quem esta logado, e derrubaria o relatorio inteiro.
const REPORT_ORDER_COLUNAS =
  'id, status, driver_id, vehicle_type, created_at, scheduled_at, estimated_delivery, actual_delivery, delay_minutes, driver:drivers(name, rating)';

export async function fetchReportOrders(startDate: Date, endDate: Date) {
  const inicio = startDate.toISOString();
  const fim = endDate.toISOString();

  const buscarLote = (from: number) =>
    supabase
      .from('lalamove_orders')
      .select(REPORT_ORDER_COLUNAS)
      .gte('created_at', inicio)
      .lte('created_at', fim)
      .order('created_at', { ascending: false })
      .range(from, from + REPORT_PAGE_SIZE - 1);
  type ReportOrderRow = NonNullable<Awaited<ReturnType<typeof buscarLote>>['data']>[number];
  const pedidos: ReportOrderRow[] = [];

  for (let pagina = 0; pagina < REPORT_MAX_PAGES; pagina++) {
    const { data, error } = await buscarLote(pagina * REPORT_PAGE_SIZE);
    if (error) throw error;
    const lote = data ?? [];
    pedidos.push(...lote);
    if (lote.length < REPORT_PAGE_SIZE) return pedidos;
  }

  logger.warn('[reportData] relatorio truncado no teto de paginas', {
    paginas: REPORT_MAX_PAGES,
    linhas: pedidos.length,
  });
  return pedidos;
}

export async function fetchReportDrivers() {
  // Etapa 106: o relatorio so conta motoristas (`drivers?.length`), entao so a
  // chave primaria trafega.
  const { data, error } = await supabase.from('drivers').select('id');
  if (error) throw error;
  return data ?? [];
}

export async function fetchReportIncidentDriverIds(startDate: Date) {
  // Etapa 175: sem teto explicito o PostgREST corta em silencio e o
  // ranking de motoristas abaixo conta menos incidentes que o real.
  const { data, error } = await supabase
    .from('driver_incidents')
    .select('driver_id')
    .gte('created_at', startDate.toISOString())
    .limit(INCIDENT_SCAN_LIMIT);
  if (error) throw error;
  return data ?? [];
}
