import { supabase } from '@/integrations/supabase/client';

// Etapa 173: os tipos moram na pagina (interface estavel), o servico so transporta.
export interface EvaluationRiskFactor {
  factor: string;
  impact: number;
  description?: string;
  weight?: number;
  score?: number;
}

export interface DriverEvaluationDTO {
  id: string;
  driver_id: string;
  order_id: string | null;
  triggered_by?: string;
  approved: boolean;
  requires_manual: boolean;
  auto_blocked: boolean;
  risk_score: number;
  risk_level: string;
  risk_factors: EvaluationRiskFactor[];
  risk_reasons: string[];
  total_deliveries: number | null;
  completed_deliveries: number | null;
  failure_rate: number | null;
  incident_count: number | null;
  recommendation: string | null;
  action_required: string | null;
  evaluated_at: string;
  created_at: string;
  drivers?: { id: string; name: string } | null;
}

export async function fetchEvaluations(): Promise<DriverEvaluationDTO[]> {
  const { data, error } = await supabase
    .from('driver_evaluations')
    .select(`
      *,
      drivers (id, name)
    `)
    .order('evaluated_at', { ascending: false })
    .limit(500);
  if (error) throw error;

  return (data ?? []).map((item) => ({
    ...item,
    risk_factors: Array.isArray(item.risk_factors)
      ? (item.risk_factors as unknown as EvaluationRiskFactor[])
      : [],
  })) as DriverEvaluationDTO[];
}

export async function fetchEvaluationDrivers(): Promise<{ id: string; name: string }[]> {
  const { data, error } = await supabase.from('drivers').select('id, name').order('name');
  if (error) throw error;
  return data ?? [];
}
