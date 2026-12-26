import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.89.0";
import { logger } from "../_shared/logger.ts";
import {
  jsonResponse,
  buildErrorBody,
  errorCodeForStatus,
  errorResponse,
  parseJsonBody,
  resolveContractVersion,
  validateContract,
} from "../_shared/contract.ts";
import { getSchema } from "../_shared/schemas.ts";
import { trackContractUsage } from "../_shared/telemetry.ts";

import { corsFor } from "../_shared/cors.ts";
import { requireCronCaller } from "../_shared/dispatcher.ts";
import { dedupByAlertId } from "../_shared/escalationDedup.ts";
import { contractSchemaResponse } from "../_shared/describe.ts";
import { payloadEscalonado } from "./mensagem.ts";

interface PendingEscalation {
  alert_id: string;
  alert_type: string;
  severity: "INFO" | "WARNING" | "CRITICAL";
  title: string;
  message: string;
  order_id: string | null;
  driver_id: string | null;
  created_at: string;
  escalation_after_seconds: number;
}

/**
 * Toda falha sai no envelope unico do contrato (code/message/fields), igual ao
 * 422 da validacao: antes cada 500 daqui saia como `{ error: "texto" }`.
 * Mantem os mesmos headers (CORS) e a mesma versao de contrato de antes.
 */
function erro(req: Request, message: string, status: number): Response {
  const version = resolveContractVersion(req);
  return jsonResponse(
    buildErrorBody(errorCodeForStatus(status), message, [], version),
    status,
    { ...corsFor(req), "Content-Type": "application/json" },
    version,
  );
}

/**
 * Escalation worker.
 * Scheduled (pg_cron) invocation that finds unacknowledged CRITICAL/WARNING
 * alerts whose escalation window has elapsed and re-dispatches them through the
 * escalation recipients configured per alert type. Designed to be idempotent:
 * send-notification stamps `escalated_at`, and get_pending_escalations only
 * returns alerts that have not yet been escalated or acknowledged.
 */
serve(async (req) => {
  const contractRes = contractSchemaResponse(req, "escalate-alerts");
  if (contractRes) return contractRes;
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsFor(req) });
  }

  // DT-04: edge publicada com verify_jwt=false. So o agendador ou o service_role.
  const semPermissao = await requireCronCaller(req);
  if (semPermissao) return semPermissao;

  try {
    // Contrato de entrada (formato único de erro 422 + versão v1/v2):
    // supabase/functions/_shared/contract.ts e _shared/schemas.ts.
    const contractVersion = resolveContractVersion(req);
    trackContractUsage("escalate-alerts", contractVersion);
    const parsedBody = await parseJsonBody(req, contractVersion);
    if (!parsedBody.ok) return errorResponse(parsedBody, corsFor(req));
    const contract = validateContract(
      getSchema("escalate-alerts", contractVersion),
      parsedBody.value,
      contractVersion,
    );
    if (!contract.ok) return errorResponse(contract, corsFor(req));

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const { data, error } = await supabase.rpc("get_pending_escalations");
    if (error) {
      logger.error("[Escalate] Failed to load pending escalations:", error);
      return erro(req, "Failed to load pending escalations", 500);
    }

    // Etapa 237: uma linha por alerta, nao uma por configuracao do tipo.
    const pending = dedupByAlertId((data ?? []) as PendingEscalation[]);
    logger.log(`[Escalate] ${pending.length} alert(s) pending escalation`);

    const results: Array<{ alert_id: string; escalated: boolean; error?: string }> = [];

    for (const alert of pending) {
      try {
        const { error: invokeError } = await supabase.functions.invoke("send-notification", {
          body: payloadEscalonado(alert),
        });

        if (invokeError) {
          logger.error(`[Escalate] Failed for ${alert.alert_id}:`, invokeError);
          results.push({ alert_id: alert.alert_id, escalated: false, error: invokeError.message });
        } else {
          results.push({ alert_id: alert.alert_id, escalated: true });
        }
      } catch (e) {
        const msg = e instanceof Error ? e.message : "Unknown error";
        logger.error(`[Escalate] Exception for ${alert.alert_id}:`, e);
        results.push({ alert_id: alert.alert_id, escalated: false, error: msg });
      }
    }

    const escalated = results.filter((r) => r.escalated).length;
    logger.log(`[Escalate] Done: ${escalated}/${pending.length} escalated`);

    return jsonResponse({ success: true, pending: pending.length, escalated, results }, 200, { ...corsFor(req), "Content-Type": "application/json" }, resolveContractVersion(req));
  } catch (error: unknown) {
    logger.error("[Escalate] Internal error:", error);
    return erro(req, "Internal server error", 500);
  }
});
