/**
 * DT-41 / P-16: `public.feature_flags.driver_auto_evaluation` e o kill-switch de
 * produto da avaliacao automatica do motorista no webhook. A tabela existe desde
 * 20260513180430 (is_enabled=false) e nenhuma edge a lia — o webhook avaliava
 * sempre. Sem linha na tabela a avaliacao acontece: e o default do seed, e uma
 * leitura que falha nao pode derrubar o fluxo de status do pedido.
 */
export interface FeatureFlagReader {
  from(table: string): {
    select(columns: string): {
      eq(column: string, value: string): {
        maybeSingle(): PromiseLike<{ data: { is_enabled?: boolean | null } | null; error: unknown }>;
      };
    };
  };
}

export const DRIVER_AUTO_EVALUATION_FLAG = "driver_auto_evaluation";

export async function driverAutoEvaluationEnabled(supabase: FeatureFlagReader): Promise<boolean> {
  const { data, error } = await supabase
    .from("feature_flags")
    .select("is_enabled")
    .eq("name", DRIVER_AUTO_EVALUATION_FLAG)
    .maybeSingle();
  if (error || !data) return true;
  return data.is_enabled !== false;
}
