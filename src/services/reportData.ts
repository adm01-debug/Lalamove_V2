import { supabase } from '@/integrations/supabase/client';

const INCIDENT_SCAN_LIMIT = 5000;

export async function fetchReportOrders(startDate: Date, endDate: Date) {
  const { data, error } = await supabase
    .from('lalamove_orders')
    .select('*, driver:drivers(name, rating)')
    .gte('created_at', startDate.toISOString())
    .lte('created_at', endDate.toISOString())
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data ?? [];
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
