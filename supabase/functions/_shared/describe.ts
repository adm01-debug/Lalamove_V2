// ============================================================================
// Descoberta de contrato — etapa 41.
//
// `GET /functions/v1/<edge>?contract=schema` devolve o contrato daquela Edge
// Function: versoes suportadas, versao default, quais estao descontinuadas e o
// JSON Schema de cada versao. Serve para o integrador (n8n, Bitrix) descobrir o
// formato sem ler o codigo nem esperar 422 em producao.
//
// Sem dependencia externa: o conversor abaixo cobre exatamente os tipos usados
// em `_shared/schemas.ts` (string, number, boolean, literal, enum, array,
// object, record, union, discriminatedUnion, unknown, null + optional/nullable/
// default/coerce). Nao renderiza `min`/`max`/`uuid` como constraints — esses
// ficam em `rules`, para o schema nao virar uma copia da validacao.
// ============================================================================

import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";
import {
  DEFAULT_VERSION,
  DEPRECATION_SCHEDULE,
  RECOMMENDED_VERSION,
  SUPPORTED_VERSIONS,
  deprecationNotice,
  jsonResponse,
  type ContractVersion,
} from "./contract.ts";
import { CONTRACT_REGISTRY, type ContractName } from "./schemas.ts";
import { corsFor } from "./cors.ts";

export type JsonSchema = Record<string, unknown>;

type Def = { typeName: string; [key: string]: unknown };

/** `_def` e privado no zod; o acesso fica restrito a este modulo. */
function def(schema: z.ZodTypeAny): Def {
  return (schema as unknown as { _def: Def })._def;
}

/** Remove Optional/Nullable/Default/Effects (coerce) mantendo o tipo interno. */
function unwrap(schema: z.ZodTypeAny): z.ZodTypeAny {
  let atual = schema;
  for (let i = 0; i < 8; i++) {
    const d = def(atual);
    if (
      d.typeName === "ZodOptional" || d.typeName === "ZodNullable" ||
      d.typeName === "ZodDefault"
    ) {
      atual = d.innerType as z.ZodTypeAny;
      continue;
    }
    if (d.typeName === "ZodEffects") {
      atual = d.schema as z.ZodTypeAny;
      continue;
    }
    break;
  }
  return atual;
}

/** Regras legiveis do campo, sem poluir o JSON Schema. */
function rules(schema: z.ZodTypeAny): string[] {
  const d = def(unwrap(schema));
  const saida: string[] = [];
  const checks = (d.checks as { kind: string; value?: unknown }[] | undefined) ?? [];
  for (const c of checks) {
    if (c.kind === "min" && typeof c.value === "number") saida.push(`min ${c.value}`);
    if (c.kind === "max" && typeof c.value === "number") saida.push(`max ${c.value}`);
    if (c.kind === "uuid") saida.push("uuid");
    if (c.kind === "email") saida.push("email");
    if (c.kind === "url") saida.push("url");
  }
  if (d.typeName === "ZodNumber") {
    if (d.checks && (d.checks as { kind: string }[]).some((c) => c.kind === "int")) saida.push("inteiro");
    if ((d.checks as { kind: string }[] | undefined)?.some((c) => c.kind === "positive")) saida.push("positivo");
    if ((d.checks as { kind: string }[] | undefined)?.some((c) => c.kind === "nonnegative")) saida.push(">= 0");
  }
  return saida;
}

/** Converte um schema zod no JSON Schema equivalente (subconjunto usado no repo). */
export function zodToJsonSchema(schema: z.ZodTypeAny): JsonSchema {
  const d = def(schema);

  switch (d.typeName) {
    case "ZodOptional":
    case "ZodNullable":
    case "ZodDefault":
    case "ZodEffects":
      return zodToJsonSchema(unwrap(schema));

    case "ZodString":
      return { type: "string" };

    case "ZodNumber":
      return { type: "number" };

    case "ZodBoolean":
      return { type: "boolean" };

    case "ZodNull":
      return { type: "null" };

    case "ZodUnknown":
    case "ZodAny":
      return {};

    case "ZodLiteral":
      return { const: d.value as unknown };

    case "ZodEnum":
      return { type: "string", enum: d.values as string[] };

    case "ZodArray":
      return { type: "array", items: zodToJsonSchema(d.type as z.ZodTypeAny) };

    case "ZodRecord":
      return { type: "object", additionalProperties: zodToJsonSchema(d.valueType as z.ZodTypeAny) };

    case "ZodUnion":
      return { anyOf: (d.options as z.ZodTypeAny[]).map(zodToJsonSchema) };

    case "ZodDiscriminatedUnion": {
      const props = (d.options as Map<string, z.ZodTypeAny>) ?? new Map();
      return {
        discriminator: { propertyName: d.discriminator as string },
        oneOf: [...props.values()].map(zodToJsonSchema),
      };
    }

    case "ZodObject": {
      const shape = (schema as z.ZodObject<z.ZodRawShape>).shape;
      const properties: Record<string, JsonSchema> = {};
      const required: string[] = [];
      for (const [chave, filho] of Object.entries(shape)) {
        properties[chave] = zodToJsonSchema(filho);
        const fd = def(filho);
        const opcional = fd.typeName === "ZodOptional" || fd.typeName === "ZodDefault";
        if (!opcional) required.push(chave);
        const regras = rules(filho);
        if (regras.length > 0) {
          (properties[chave] as Record<string, unknown>).rules = regras;
        }
      }
      const json: JsonSchema = { type: "object", properties };
      if (required.length > 0) json.required = required;
      return json;
    }

    default:
      // Tipo nao previsto: declara aberto em vez de mentir sobre o formato.
      return { description: `tipo nao mapeado: ${d.typeName}` };
  }
}

export interface ContractSchemaVersion {
  deprecated: boolean;
  sunsetDate: string | null;
  jsonSchema: JsonSchema;
}

export interface ContractDescription {
  contract: string;
  default: ContractVersion;
  recommended: ContractVersion;
  supported: readonly ContractVersion[];
  deprecated: readonly ContractVersion[];
  versions: Record<string, ContractSchemaVersion>;
  migrationGuide: string;
}

export function isKnownContract(name: string): name is ContractName {
  return Object.prototype.hasOwnProperty.call(CONTRACT_REGISTRY, name);
}

/**
 * Descreve um contrato. Retorna `null` quando a Edge Function nao tem contrato
 * registrado (ex.: workers de cron que so leem a query).
 */
export function describeContract(name: string): ContractDescription | null {
  if (!isKnownContract(name)) return null;

  const versions: Record<string, ContractSchemaVersion> = {};
  for (const versao of SUPPORTED_VERSIONS) {
    const aviso = deprecationNotice(versao);
    versions[versao] = {
      deprecated: aviso !== null,
      sunsetDate: DEPRECATION_SCHEDULE[versao]?.sunsetDate ?? null,
      jsonSchema: zodToJsonSchema(CONTRACT_REGISTRY[name][versao]),
    };
  }

  return {
    contract: name,
    default: DEFAULT_VERSION,
    recommended: RECOMMENDED_VERSION,
    supported: SUPPORTED_VERSIONS,
    deprecated: SUPPORTED_VERSIONS.filter((v) => deprecationNotice(v) !== null),
    versions,
    migrationGuide: "docs/API_CONTRACTS.md#versionamento-v1v2",
  };
}

export const UNKNOWN_CONTRACT_BODY = {
  error: {
    code: "UNKNOWN_CONTRACT",
    message:
      "Esta Edge Function nao publica contrato de payload. Consulte docs/API_CONTRACTS.md.",
    fields: [],
  },
} as const;

/**
 * Rota de descoberta: `GET <edge>?contract=schema`.
 *
 * Devolve `null` quando nao e a rota de descoberta, para a Edge Function seguir
 * o fluxo normal. Chamar logo no inicio do `Deno.serve`:
 *
 *   const schemaRes = contractSchemaResponse(req, "login-guard");
 *   if (schemaRes) return schemaRes;
 *
 * Publica de proposito: o corpo sao os schemas do payload, sem dado de negocio,
 * e o integrador precisa descobrir o formato ANTES de ter credencial.
 */
export function contractSchemaResponse(req: Request, contractName: string): Response | null {
  if (req.method !== "GET") return null;

  let url: URL;
  try {
    url = new URL(req.url);
  } catch {
    return null;
  }
  if (url.searchParams.get("contract") !== "schema") return null;

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    // O contrato muda com o deploy; o cliente revalida em vez de guardar 1 dia.
    "Cache-Control": "public, max-age=300",
    ...corsFor(req),
  };

  const descricao = describeContract(contractName);
  if (!descricao) {
    return jsonResponse(UNKNOWN_CONTRACT_BODY, 404, headers);
  }
  return jsonResponse(descricao, 200, headers);
}
