// ============================================================================
// Contract Layer — Validação de schema + formato único de erro para todas as
// Edge Functions e webhooks.
//
// Objetivos (Front-End/Back-End Sênior):
//  - Formato de erro 422 CONSISTENTE em TODOS os endpoints:
//      { error: { code, message, fields: [{ field, message, code }] }, meta }
//  - Versionamento de contrato (v1/v2) resolvido por header/query, com
//    compatibilidade retroativa garantida por testes.
//  - Helpers puros (sem I/O) para permitir testes de contrato determinísticos.
// ============================================================================

import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

// ── Versionamento ───────────────────────────────────────────────────────────

export type ContractVersion = "v1" | "v2";

export const SUPPORTED_VERSIONS: readonly ContractVersion[] = ["v1", "v2"] as const;
export const DEFAULT_VERSION: ContractVersion = "v1";
/** Versão recomendada para novas integrações e migração. */
export const RECOMMENDED_VERSION: ContractVersion = "v2";

// ── Estratégia de deprecação ─────────────────────────────────────────────────
//
// Ciclo de vida de uma versão de contrato:
//   1. ATIVA        — suportada, sem avisos.
//   2. DEPRECATED   — ainda aceita e processada normalmente, mas TODA resposta
//                     (incluindo erros 422) sinaliza a deprecação via:
//                       • corpo:   meta.deprecation { message, sunsetDate, ... }
//                       • headers: `Warning: 299` (RFC 7234) e `Sunset` (RFC 8594)
//                     Objetivo: dar visibilidade acionável ao integrador ANTES
//                     da remoção, sem quebrar o contrato existente.
//   3. REMOVIDA     — retirada de SUPPORTED_VERSIONS após a data de sunset;
//                     passa a ser resolvida como UNSUPPORTED_VERSION.
//
// `v1` está DEPRECATED: continua funcionando até o sunset, mas todos os clientes
// devem migrar para `v2` (superset retrocompatível). Como `v1` também é a
// DEFAULT, requisições sem header explícito recebem o aviso — o que é
// intencional para acelerar a migração.
export const DEPRECATED_VERSIONS: readonly ContractVersion[] = ["v1"] as const;

/** Cronograma de sunset (data ISO) por versão descontinuada. */
export const DEPRECATION_SCHEDULE: Partial<
  Record<ContractVersion, { sunsetDate: string }>
> = {
  v1: { sunsetDate: "2026-12-31" },
};

export interface DeprecationInfo {
  version: ContractVersion;
  deprecated: true;
  message: string;
  /** Data (ISO) a partir da qual a versão poderá ser removida. */
  sunsetDate: string;
  /** Versão para a qual o integrador deve migrar. */
  recommendedVersion: ContractVersion;
  /** Documentação da migração. */
  migrationGuide: string;
}

/**
 * Resolve a versão do contrato a partir de (em ordem de precedência):
 *   1. Header `x-contract-version`
 *   2. Query param `?v=` ou `?version=`
 *   3. DEFAULT_VERSION
 * Aceita valores como "v1", "1", "V2" de forma tolerante.
 */
export function resolveContractVersion(req: Request): ContractVersion {
  const url = safeUrl(req.url);
  const raw =
    req.headers.get("x-contract-version") ??
    url?.searchParams.get("v") ??
    url?.searchParams.get("version") ??
    "";

  const normalized = normalizeVersion(raw);
  return normalized ?? DEFAULT_VERSION;
}

export function normalizeVersion(raw: string): ContractVersion | null {
  const v = raw.trim().toLowerCase();
  if (!v) return null;
  const candidate = (v.startsWith("v") ? v : `v${v}`) as ContractVersion;
  return SUPPORTED_VERSIONS.includes(candidate) ? candidate : null;
}

export function isDeprecated(version: ContractVersion): boolean {
  return DEPRECATED_VERSIONS.includes(version);
}

/**
 * Retorna metadados de deprecação para uma versão, ou `null` se estiver ativa.
 * Usado tanto no corpo (meta.deprecation) quanto nos headers de resposta.
 */
export function deprecationNotice(
  version: ContractVersion,
): DeprecationInfo | null {
  if (!isDeprecated(version)) return null;
  const sunsetDate = DEPRECATION_SCHEDULE[version]?.sunsetDate ?? "";
  return {
    version,
    deprecated: true,
    message:
      `A versão de contrato '${version}' está descontinuada e será removida em ` +
      `${sunsetDate || "data a definir"}. Migre para '${RECOMMENDED_VERSION}' ` +
      `(superset retrocompatível) enviando o header 'x-contract-version: ${RECOMMENDED_VERSION}'.`,
    sunsetDate,
    recommendedVersion: RECOMMENDED_VERSION,
    migrationGuide: "docs/API_CONTRACTS.md#versionamento-v1v2",
  };
}

// ── Telemetria de uso de versão (deprecação) ─────────────────────────────────

export interface ContractUsageEvent {
  contractName: string;
  contractVersion: ContractVersion;
  deprecated: boolean;
  /** ISO timestamp do evento. */
  timestamp: string;
}

/**
 * Constrói (de forma PURA e testável) o evento de telemetria de uso de contrato.
 * Não executa I/O — a persistência é responsabilidade de `telemetry.ts`.
 */
export function buildContractUsageEvent(
  contractName: string,
  version: ContractVersion,
): ContractUsageEvent {
  return {
    contractName,
    contractVersion: version,
    deprecated: isDeprecated(version),
    timestamp: new Date().toISOString(),
  };
}

// ── Formato único de erro ─────────────────────────────────────────────────────

export interface ContractFieldError {
  field: string;
  message: string;
  code: string;
}

export interface ContractErrorBody {
  error: {
    code: string;
    message: string;
    fields: ContractFieldError[];
  };
  meta: {
    contractVersion: ContractVersion;
    timestamp: string;
    /** Presente somente quando a versão usada está descontinuada. */
    deprecation?: DeprecationInfo;
  };
}

export const ERROR_CODES = {
  VALIDATION_FAILED: "VALIDATION_FAILED",
  INVALID_JSON: "INVALID_JSON",
  UNSUPPORTED_VERSION: "UNSUPPORTED_VERSION",
  UNAUTHORIZED: "UNAUTHORIZED",
  RATE_LIMITED: "RATE_LIMITED",
  // Orçamento mensal de um provedor de mapas esgotado (`geo_budget.hard_stop`).
  // Distinto de RATE_LIMITED: aquele é "espere 1 minuto", este é "acabou o saldo".
  GEO_BUDGET_EXCEEDED: "GEO_BUDGET_EXCEEDED",
  // Chamador sem permissao para a acao (403) e pedido malformado sem ser
  // validacao de schema (400). Os dois eram usados como literal/cast em
  // `bitrix24-sync` e `new-device-alert` e nao existiam aqui: o corpo de erro
  // saia com `code: undefined`.
  FORBIDDEN: "FORBIDDEN",
  INVALID_REQUEST: "INVALID_REQUEST",
  INTERNAL_ERROR: "INTERNAL_ERROR",
} as const;

export type ErrorCode = (typeof ERROR_CODES)[keyof typeof ERROR_CODES];

/**
 * Codigo do envelope a partir do status HTTP, para as falhas que nao vem da
 * validacao de schema. Mantem o mapeamento num lugar so: sem isso cada edge
 * escolhia um literal diferente (ou `code: undefined`) para o mesmo 401.
 */
export function errorCodeForStatus(status: number): ErrorCode {
  if (status === 401) return ERROR_CODES.UNAUTHORIZED;
  if (status === 403) return ERROR_CODES.FORBIDDEN;
  if (status === 422) return ERROR_CODES.VALIDATION_FAILED;
  if (status === 429) return ERROR_CODES.RATE_LIMITED;
  if (status >= 500) return ERROR_CODES.INTERNAL_ERROR;
  return ERROR_CODES.INVALID_REQUEST;
}

/**
 * Converte um ZodError em lista de campos no formato único.
 * Cada issue vira { field, message, code } — `field` usa dot-notation.
 */
export function zodIssuesToFields(error: z.ZodError): ContractFieldError[] {
  return error.issues.map((issue) => ({
    field: issue.path.length > 0 ? issue.path.join(".") : "(root)",
    message: issue.message,
    code: issue.code,
  }));
}

export function buildErrorBody(
  code: ErrorCode,
  message: string,
  fields: ContractFieldError[],
  version: ContractVersion,
): ContractErrorBody {
  const deprecation = deprecationNotice(version);
  return {
    error: { code, message, fields },
    meta: {
      contractVersion: version,
      timestamp: new Date().toISOString(),
      // Aviso claro embutido no próprio erro 422 para versões descontinuadas.
      ...(deprecation ? { deprecation } : {}),
    },
  };
}

// ── Resultado de validação (puro, testável) ──────────────────────────────────

export type ContractResult<T> =
  | { ok: true; data: T; version: ContractVersion }
  | { ok: false; status: number; body: ContractErrorBody; version: ContractVersion };

/**
 * Valida `input` contra `schema` e retorna um resultado discriminado.
 * Falhas de validação usam SEMPRE status 422 e o formato único de erro.
 */
export function validateContract<T>(
  schema: z.ZodType<T>,
  input: unknown,
  version: ContractVersion = DEFAULT_VERSION,
): ContractResult<T> {
  const parsed = schema.safeParse(input);
  if (parsed.success) {
    return { ok: true, data: parsed.data, version };
  }
  return {
    ok: false,
    status: 422,
    version,
    body: buildErrorBody(
      ERROR_CODES.VALIDATION_FAILED,
      "A validação do payload falhou. Verifique os campos informados.",
      zodIssuesToFields(parsed.error),
      version,
    ),
  };
}

// ── Helpers de Response (usados pelas Edge Functions) ─────────────────────────

export function jsonResponse(
  body: unknown,
  status: number,
  headers: Record<string, string>,
  version?: ContractVersion,
): Response {
  const finalHeaders: Record<string, string> = {
    ...headers,
    "Content-Type": "application/json",
  };
  if (version) {
    finalHeaders["x-contract-version"] = version;
    const deprecation = deprecationNotice(version);
    if (deprecation) {
      // RFC 7234 (Warning) + RFC 8594 (Sunset) + Link para o guia de migração.
      finalHeaders["Warning"] =
        `299 - "${deprecation.message}"`;
      if (deprecation.sunsetDate) {
        finalHeaders["Sunset"] = new Date(
          `${deprecation.sunsetDate}T23:59:59Z`,
        ).toUTCString();
      }
      finalHeaders["Deprecation"] = "true";
      finalHeaders["Link"] =
        `<${deprecation.migrationGuide}>; rel="deprecation"`;
    }
  }
  return new Response(JSON.stringify(body), { status, headers: finalHeaders });
}

export function errorResponse(
  result: Extract<ContractResult<unknown>, { ok: false }>,
  headers: Record<string, string>,
): Response {
  return jsonResponse(result.body, result.status, headers, result.version);
}

/**
 * Lê e faz parse do corpo JSON com erro no formato único caso seja inválido.
 */
export async function parseJsonBody(
  req: Request,
  version: ContractVersion,
): Promise<JsonParseResult> {
  return parseJsonText(await req.text(), version);
}

/**
 * Mesma validação de `parseJsonBody`, mas sobre um corpo JÁ LIDO. Usada pelos
 * proxies que precisam repassar os bytes originais (o HMAC do webhook da
 * Lalamove é calculado sobre o corpo cru), portanto não podem reconsumir o
 * stream da requisição.
 */
export function parseJsonText(
  text: string,
  version: ContractVersion,
): JsonParseResult {
  try {
    const value = text ? JSON.parse(text) : {};
    return { ok: true, value };
  } catch {
    return {
      ok: false,
      status: 422,
      version,
      body: buildErrorBody(
        ERROR_CODES.INVALID_JSON,
        "Corpo da requisição não é um JSON válido.",
        [{ field: "(body)", message: "Malformed JSON", code: "invalid_json" }],
        version,
      ),
    };
  }
}

export type JsonParseResult =
  | { ok: true; value: unknown }
  | { ok: false; status: number; body: ContractErrorBody; version: ContractVersion };

function safeUrl(url: string): URL | null {
  try {
    return new URL(url);
  } catch {
    return null;
  }
}
