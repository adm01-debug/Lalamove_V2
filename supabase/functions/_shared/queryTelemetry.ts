import { createClient } from 'npm:@supabase/supabase-js@2';

/**
 * Item 803 — telemetria por endpoint em `query_telemetry`.
 *
 * Nasceu dentro do `lalamove-gateway` (Etapa 27) e ficou só ali: criar,
 * cancelar e consultar pedido não passam pelo gateway, então o painel de
 * telemetria não mostrava os fluxos principais. Agora a mesma gravação é
 * compartilhada por `lalamove-api`, `lalamove-uapi` e `lalamove-gateway`.
 *
 * Best-effort: nunca derruba a requisição principal.
 */
export async function recordQueryTelemetry(context: {
  operation: string;
  tableName: string;
  action: string;
  durationMs: number;
  status: number;
  errorMessage?: string | null;
}): Promise<void> {
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!serviceKey) return;

  const severity = context.status >= 400 ? 'error' : context.durationMs >= 3000 ? 'slow' : 'normal';

  try {
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, serviceKey);
    const { error } = await admin.from('query_telemetry').insert({
      operation: context.operation,
      table_name: context.tableName,
      rpc_name: context.action,
      duration_ms: Math.max(0, Math.round(context.durationMs)),
      severity,
      error_message: context.errorMessage ?? null,
    });
    if (error) console.error('[query-telemetry] insert failed', error.message);
  } catch (err) {
    console.error('[query-telemetry] error', err);
  }
}
