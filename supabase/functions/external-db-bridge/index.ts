import { createClient } from "https://esm.sh/@supabase/supabase-js@2.89.0";
import {
  errorResponse,
  parseJsonBody,
  resolveContractVersion,
  jsonResponse,
  buildErrorBody,
  errorCodeForStatus,
  ERROR_CODES,
  validateContract,
} from "../_shared/contract.ts";
import { getSchema } from "../_shared/schemas.ts";
import { trackContractUsage } from "../_shared/telemetry.ts";
import { requireRole } from "../_shared/auth.ts";

import { corsFor } from "../_shared/cors.ts";
import { contractSchemaResponse } from "../_shared/describe.ts";

const SLOW_QUERY_THRESHOLD_MS = 3000;
const VERY_SLOW_QUERY_THRESHOLD_MS = 8000;

interface QueryPayload {
  operation: "select" | "insert" | "update" | "delete" | "rpc";
  table?: string;
  rpc_name?: string;
  select?: string;
  filters?: Record<string, unknown>;
  body?: unknown;
  limit?: number;
  offset?: number;
  order?: { column: string; ascending?: boolean };
  count_mode?: "exact" | "planned" | "estimated";
}

interface TelemetryData {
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
}

export function classifySeverity(durationMs: number, errorMessage: string | null): string {
  if (errorMessage) return "error";
  if (durationMs >= VERY_SLOW_QUERY_THRESHOLD_MS) return "very_slow";
  if (durationMs >= SLOW_QUERY_THRESHOLD_MS) return "slow";
  return "normal";
}

export function buildTelemetry(
  payload: QueryPayload,
  durationMs: number,
  recordCount: number | null,
  errorMessage: string | null,
  userId: string | null,
): TelemetryData {
  const severity = classifySeverity(durationMs, errorMessage);
  return {
    operation: payload.operation,
    table_name: payload.table || null,
    rpc_name: payload.rpc_name || null,
    duration_ms: Math.round(durationMs),
    record_count: recordCount,
    query_limit: payload.limit ?? null,
    query_offset: payload.offset ?? null,
    count_mode: payload.count_mode ?? null,
    severity,
    error_message: errorMessage,
    user_id: userId,
  };
}

function emitStructuredLog(telemetry: TelemetryData): void {
  const icon = telemetry.severity === "very_slow" ? "🔴"
    : telemetry.severity === "slow" ? "🟡"
    : telemetry.severity === "error" ? "❌"
    : "✅";

  const target = telemetry.rpc_name || telemetry.table_name || "unknown";
  const line = `${icon} [telemetry] ${telemetry.operation}:${target} ${telemetry.duration_ms}ms` +
    ` | records=${telemetry.record_count ?? "-"}` +
    ` limit=${telemetry.query_limit ?? "-"}` +
    ` offset=${telemetry.query_offset ?? "-"}` +
    ` count=${telemetry.count_mode ?? "-"}`;

  if (telemetry.severity === "very_slow") {
    console.warn(`⚠️ VERY SLOW QUERY: ${line}`);
  } else if (telemetry.severity === "slow") {
    console.warn(`⚠️ SLOW QUERY: ${line}`);
  } else if (telemetry.severity === "error") {
    console.error(`${line} error=${telemetry.error_message}`);
  } else {
    console.info(line);
  }
}

// deno-lint-ignore no-explicit-any
export async function emitTelemetry(
  supabaseLocal: any,
  telemetry: TelemetryData,
): Promise<void> {
  emitStructuredLog(telemetry);

  if (telemetry.severity === "normal") return;

  try {
    supabaseLocal
      .from("query_telemetry")
      .insert(telemetry as unknown as Record<string, unknown>)
      .then(({ error: insertErr }: { error: { message: string } | null }) => {
        if (insertErr) console.warn("[telemetry-persist] Insert failed:", insertErr.message);
      });
  } catch (err) {
    console.error("Failed to persist telemetry:", err);
  }
}

// deno-lint-ignore no-explicit-any
async function executeExternalQuery(
  externalClient: any,
  payload: QueryPayload,
): Promise<{ data: unknown; count: number | null; error: string | null }> {
  if (payload.operation === "rpc" && payload.rpc_name) {
    const { data, error } = await externalClient.rpc(
      payload.rpc_name,
      (payload.body as Record<string, unknown>) || {},
    );
    return {
      data,
      count: Array.isArray(data) ? data.length : null,
      error: error?.message || null,
    };
  }

  if (!payload.table) {
    return { data: null, count: null, error: "Missing table name" };
  }

  if (payload.operation === "select") {
    let query = externalClient
      .from(payload.table)
      .select(payload.select || "*", {
        count: payload.count_mode || undefined,
      });

    if (payload.filters) {
      for (const [col, val] of Object.entries(payload.filters)) {
        query = query.eq(col, val as string | number | boolean);
      }
    }
    if (payload.order) {
      query = query.order(payload.order.column, {
        ascending: payload.order.ascending ?? true,
      });
    }
    if (payload.limit) query = query.limit(payload.limit);
    if (payload.offset) query = query.range(payload.offset, payload.offset + (payload.limit || 100) - 1);

    const { data, count, error } = await query;
    return {
      data,
      count: count ?? (Array.isArray(data) ? data.length : null),
      error: error?.message || null,
    };
  }

  if (payload.operation === "insert") {
    const { data, error } = await externalClient
      .from(payload.table)
      .insert(payload.body as Record<string, unknown>)
      .select();
    return {
      data,
      count: Array.isArray(data) ? data.length : null,
      error: error?.message || null,
    };
  }

  if (payload.operation === "update") {
    if (!payload.filters || Object.keys(payload.filters).length === 0) {
      return { data: null, count: null, error: "Update requires filters" };
    }
    let query = externalClient
      .from(payload.table)
      .update(payload.body as Record<string, unknown>);
    for (const [col, val] of Object.entries(payload.filters)) {
      query = query.eq(col, val as string | number | boolean);
    }
    const { data, error } = await query.select();
    return {
      data,
      count: Array.isArray(data) ? data.length : null,
      error: error?.message || null,
    };
  }

  if (payload.operation === "delete") {
    if (!payload.filters || Object.keys(payload.filters).length === 0) {
      return { data: null, count: null, error: "Delete requires filters" };
    }
    let query = externalClient.from(payload.table).delete();
    for (const [col, val] of Object.entries(payload.filters)) {
      query = query.eq(col, val as string | number | boolean);
    }
    const { data, error } = await query.select();
    return {
      data,
      count: Array.isArray(data) ? data.length : null,
      error: error?.message || null,
    };
  }

  return { data: null, count: null, error: `Unknown operation: ${payload.operation}` };
}

/**
 * Toda falha sai no envelope unico do contrato (code/message/fields), igual ao
 * 422 da validacao: antes cada status daqui saia como `{ error: "texto" }`.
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

Deno.serve(async (req) => {
  const contractRes = contractSchemaResponse(req, "external-db-bridge");
  if (contractRes) return contractRes;
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsFor(req) });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return erro(req, "Unauthorized", 401);
    }

    // Apenas administradores: leitura E escrita no banco externo rodam com a
    // service_role dele (ignora RLS). A checagem anterior lia só o claim
    // `app_metadata.role`, que nenhuma conta do projeto carrega — na prática
    // nenhum admin real passava e o portão nunca era exercido. `requireRole` é
    // a fonte canônica (claim + `public.user_roles`), a mesma de
    // external-companies.
    // Item 750: esta edge escreve no banco EXTERNO com a service_role de la
    // (ignora RLS). Admin sem segundo fator nao pode disparar isso.
    const authCheck = await requireRole(req, ["admin"], corsFor(req), { requireMfa: true });
    if (authCheck.error) return authCheck.error;

    const supabaseLocal = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } },
    );
    const { data: { user } } = await supabaseLocal.auth.getUser();
    const userId = user?.id ?? null;

    // Contrato de entrada (422 no formato único + versão v1/v2). Roda DEPOIS
    // da autenticação para que origem não autorizada continue recebendo 401.
    const contractVersion = resolveContractVersion(req);
    trackContractUsage("external-db-bridge", contractVersion);
    const parsedBody = await parseJsonBody(req, contractVersion);
    if (!parsedBody.ok) return errorResponse(parsedBody, corsFor(req));
    const contract = validateContract(
      getSchema("external-db-bridge", contractVersion),
      parsedBody.value,
      contractVersion,
    );
    if (!contract.ok) return errorResponse(contract, corsFor(req));
    const payload = contract.data as QueryPayload;

    // Allowlist de tabelas e RPCs permitidas (defense-in-depth).
    const ALLOWED_TABLES = new Set(["companies", "customers", "suppliers", "carriers", "contacts"]);
    const ALLOWED_RPCS = new Set<string>(
      (Deno.env.get("EXTERNAL_DB_ALLOWED_RPCS") ?? "").split(",").filter(Boolean),
    );
    if (payload.table && !ALLOWED_TABLES.has(payload.table)) {
      return erro(req, `Table '${payload.table}' not allowed`, 403);
    }
    // Sem EXTERNAL_DB_ALLOWED_RPCS a lista é vazia e nada é liberado: antes a
    // condição `size > 0` deixava a bridge chamar QUALQUER função do banco
    // externo (inclusive as que apagam ou recalculam).
    if (payload.rpc_name && !ALLOWED_RPCS.has(payload.rpc_name)) {
      return erro(req, `RPC '${payload.rpc_name}' not allowed`, 403);
    }

    // External DB client
    const externalUrl = Deno.env.get("EXTERNAL_SUPABASE_URL");
    const externalKey = Deno.env.get("EXTERNAL_SUPABASE_SERVICE_ROLE_KEY");
    if (!externalUrl || !externalKey) {
      return erro(req, "External database not configured", 500);
    }

    const externalClient = createClient(externalUrl, externalKey);

    // Execute with timing
    const startTime = performance.now();
    const result = await executeExternalQuery(externalClient, payload);
    const durationMs = performance.now() - startTime;

    // Build and emit telemetry
    const telemetry = buildTelemetry(
      payload,
      durationMs,
      result.count,
      result.error,
      userId,
    );

    // Use service role for telemetry insert (bypass RLS)
    const supabaseService = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );
    await emitTelemetry(supabaseService, telemetry);

    // Etapa 36: a mensagem do PostgREST (relation, coluna, constraint) fica no
    // log; o cliente recebe o codigo estavel. E 500, nao 422: 422 e reservado a
    // falha de validacao de payload (contract.ts) e saia daqui com o corpo do
    // caminho feliz, sem `error.code` nem `fields` — indistinguivel, para quem
    // chama, do 422 que a propria edge emite via `errorResponse`.
    if (result.error) {
      console.error("[external-db-bridge] consulta falhou:", result.error);
      return jsonResponse(
        buildErrorBody(
          ERROR_CODES.INTERNAL_ERROR,
          "Erro ao consultar o banco externo",
          [],
          resolveContractVersion(req),
        ),
        500,
        { ...corsFor(req), "Content-Type": "application/json" },
        resolveContractVersion(req),
      );
    }

    const responseBody = {
      data: result.data,
      count: result.count,
      error: null,
      telemetry: {
        duration_ms: telemetry.duration_ms,
        severity: telemetry.severity,
      },
    };

    return jsonResponse(
      responseBody,
      200,
      { ...corsFor(req), "Content-Type": "application/json" },
      resolveContractVersion(req),
    );
  } catch (err: unknown) {
    console.error("external-db-bridge error:", err);
    // Etapa 36: o 500 nunca devolve a mensagem interna — ela vai para o log
    // acima. O cliente recebe o código estável e o `requestId` para cruzar.
    return jsonResponse(
      buildErrorBody(
        ERROR_CODES.INTERNAL_ERROR,
        "Erro interno ao consultar o banco externo",
        [],
        resolveContractVersion(req),
      ),
      500,
      { ...corsFor(req), "Content-Type": "application/json" },
      resolveContractVersion(req),
    );
  }
});
