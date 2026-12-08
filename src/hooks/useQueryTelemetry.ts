import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/**
 * Etapa 79: a pagina de telemetria consultava a tabela por `fetch` cru. O
 * acesso ao banco fica no hook (a camada de servico), como nas demais telas —
 * `src/pages` nao pode chamar `supabase.from` (etapa 173).
 */
export interface TelemetryRow {
  id: string;
  operation: string;
  table_name: string | null;
  rpc_name: string | null;
  duration_ms: number;
  record_count: number | null;
  query_limit: number | null;
  query_offset: number | null;
  count_mode: string | null;
  severity: string;
  error_message: string | null;
  user_id: string | null;
  created_at: string;
}

export type TelemetrySeverityFilter = "all" | "slow" | "very_slow" | "error";
export type TelemetryTimeFilter = "1h" | "6h" | "24h" | "7d" | "custom";

const MS_POR_FILTRO: Record<string, number> = {
  "1h": 60 * 60 * 1000,
  "6h": 6 * 60 * 60 * 1000,
  "24h": 24 * 60 * 60 * 1000,
  "7d": 7 * 24 * 60 * 60 * 1000,
};

export function calcularJanela(
  timeFilter: TelemetryTimeFilter,
  customDateFrom?: Date,
  customDateTo?: Date,
): { from: string; to: string } {
  const now = new Date();
  if (timeFilter === "custom" && customDateFrom) {
    const fromDate = new Date(customDateFrom);
    fromDate.setHours(0, 0, 0, 0);
    const toDate = customDateTo ? new Date(customDateTo) : new Date();
    toDate.setHours(23, 59, 59, 999);
    return { from: fromDate.toISOString(), to: toDate.toISOString() };
  }
  const janela = MS_POR_FILTRO[timeFilter] ?? MS_POR_FILTRO["24h"];
  return { from: new Date(now.getTime() - janela).toISOString(), to: now.toISOString() };
}

export function useQueryTelemetry(params: {
  severity: TelemetrySeverityFilter;
  timeFilter: TelemetryTimeFilter;
  customDateFrom?: Date;
  customDateTo?: Date;
}) {
  const { severity, timeFilter, customDateFrom, customDateTo } = params;
  return useQuery<TelemetryRow[]>({
    queryKey: [
      "query-telemetry",
      severity,
      timeFilter,
      customDateFrom?.toISOString(),
      customDateTo?.toISOString(),
    ],
    queryFn: async () => {
      const { from, to } = calcularJanela(timeFilter, customDateFrom, customDateTo);
      let consulta = supabase
        .from("query_telemetry")
        .select("id, operation, table_name, rpc_name, duration_ms, record_count, query_limit, query_offset, count_mode, severity, error_message, user_id, created_at")
        .gte("created_at", from)
        .lte("created_at", to)
        .order("created_at", { ascending: false })
        .limit(500);
      if (severity !== "all") consulta = consulta.eq("severity", severity);
      const { data, error } = await consulta;
      if (error) throw new Error(`Telemetry fetch failed: ${error.message}`);
      return (data ?? []) as TelemetryRow[];
    },
    refetchInterval: 30000,
    staleTime: 10000,
  });
}

export function useLimparQueryTelemetry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (threshold: string) => {
      const { error } = await supabase
        .from("query_telemetry")
        .delete()
        .lt("created_at", threshold);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["query-telemetry"] });
    },
  });
}