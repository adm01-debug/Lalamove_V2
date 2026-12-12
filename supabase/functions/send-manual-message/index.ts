import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import {
  resolveContractVersion,
  jsonResponse,
  parseJsonBody,
  validateContract,
  errorResponse,
} from "../_shared/contract.ts";
import { getSchema } from "../_shared/schemas.ts";
import { trackContractUsage } from "../_shared/telemetry.ts";
import { requireRole } from "../_shared/auth.ts";
import { corsFor } from "../_shared/cors.ts";
import { contractSchemaResponse } from "../_shared/describe.ts";
import {
  sendManualDriverMessage,
  type ManualMessageClient,
} from "../_shared/messaging/manual.ts";

/**
 * Etapa 132: mensagem manual do operador ao motorista de um pedido.
 *
 * Existe como edge propria porque `send-notification` so aceita chamada com
 * `service_role` - o front nunca fala com ele. O RBAC aqui e o mesmo da tela de
 * pedido (Z10): `operator` ou acima, resolvido em `public.user_roles`.
 */

interface ManualBody {
  order_id: string;
  text: string;
}

async function serviceClient(): Promise<ManualMessageClient> {
  const { createClient } = await import("https://esm.sh/@supabase/supabase-js@2.39.3");
  return createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  ) as unknown as ManualMessageClient;
}

/**
 * `requireRole` so devolve o erro; o `sub` do JWT e a identidade que vai para o
 * ledger. Chamada interna (service_role) nao tem `sub`: fica registrada como
 * `service_role`, igual ao resto das edges.
 */
function callerId(req: Request): string {
  const bearer = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "").trim() ?? "";
  const parts = bearer.split(".");
  if (parts.length !== 3) return "service_role";
  try {
    const payload = JSON.parse(
      atob(parts[1].replace(/-/g, "+").replace(/_/g, "/")),
    ) as { sub?: unknown };
    return typeof payload.sub === "string" ? payload.sub : "service_role";
  } catch {
    return "desconhecido";
  }
}

function body(status: number, payload: Record<string, unknown>, req: Request): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...corsFor(req), "Content-Type": "application/json" },
  });
}

serve(async (req) => {
  const contractRes = contractSchemaResponse(req, "send-manual-message");
  if (contractRes) return contractRes;
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsFor(req) });
  }
  try {
    const version = resolveContractVersion(req);
    trackContractUsage("send-manual-message", version);
    const parsedBody = await parseJsonBody(req, version);
    if (!parsedBody.ok) return errorResponse(parsedBody, corsFor(req));

    const validation = validateContract(
      getSchema("send-manual-message", version),
      parsedBody.value,
      version,
    );
    if (!validation.ok) return errorResponse(validation, corsFor(req));

    const auth = await requireRole(req, ["operator", "manager", "admin"], corsFor(req));
    if (auth.error) return auth.error;

    const { order_id, text } = validation.data as ManualBody;
    const supabase = await serviceClient();

    const { data: pedido, error: pedidoError } = await supabase
      .from("lalamove_orders")
      .select("id, driver_id")
      .eq("id", order_id)
      .maybeSingle();
    if (pedidoError) {
      console.error("[Manual] Falha ao ler pedido:", pedidoError.message);
      return body(500, { outcome: "failed", reason: "erro_ao_ler_pedido" }, req);
    }
    if (!pedido) return body(404, { outcome: "blocked", reason: "pedido_desconhecido" }, req);

    const driverId = (pedido as { driver_id?: unknown }).driver_id;
    if (typeof driverId !== "string" || !driverId) {
      return body(409, { outcome: "blocked", reason: "pedido_sem_motorista" }, req);
    }

    const resultado = await sendManualDriverMessage(supabase, {
      orderId: order_id,
      driverId,
      text,
      operatorId: callerId(req),
    });

    const status = resultado.outcome === "sent" ? 200 : resultado.outcome === "blocked" ? 409 : 502;
    return body(status, { ...resultado }, req);
  } catch (error) {
    console.error("[Manual] Erro inesperado:", error);
    return jsonResponse({ outcome: "failed", reason: "erro_inesperado" }, 500, corsFor(req));
  }
});
