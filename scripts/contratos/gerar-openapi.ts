/**
 * Gera `docs/integracoes/openapi-edges.yaml` — especificacao OpenAPI 3.1 das
 * Edge Functions com contrato de payload registrado em `_shared/schemas.ts`.
 *
 * A fonte e o proprio registro (`CONTRACT_REGISTRY`) convertido pelo mesmo
 * `zodToJsonSchema` da rota de descoberta (`_shared/describe.ts`), para o YAML
 * e o `GET <edge>?contract=schema` nunca divergirem. A rota de descoberta so e
 * documentada nas edges cujo `index.ts` chama `contractSchemaResponse` — o
 * documento reflete o que a edge realmente publica.
 *
 * Uso:
 *   deno run --allow-read --allow-env --allow-write scripts/contratos/gerar-openapi.ts
 *   deno run --allow-read --allow-env scripts/contratos/gerar-openapi.ts --check
 *
 * `--check` falha quando o YAML commitado diverge do registro; e o que o
 * `contract.test.ts` roda no CI.
 */
import {
  CONTRACT_REGISTRY,
  OPTIONAL_BODY_CONTRACTS,
  type ContractName,
} from "../../supabase/functions/_shared/schemas.ts";
import { readFileSync } from "node:fs";
import { describeContract } from "../../supabase/functions/_shared/describe.ts";
import {
  DEFAULT_VERSION,
  RECOMMENDED_VERSION,
  SUPPORTED_VERSIONS,
} from "../../supabase/functions/_shared/contract.ts";

export const DESTINO = new URL(
  "../../docs/integracoes/openapi-edges.yaml",
  import.meta.url,
);

type YamlValor =
  | string
  | number
  | boolean
  | null
  | YamlValor[]
  | { [chave: string]: YamlValor };

const PALAVRAS_RESERVADAS = new Set(["true", "false", "null", "yes", "no", "on", "off", "~"]);

function precisaAspas(valor: string): boolean {
  if (valor === "" || /^\s|\s$/.test(valor)) return true;
  if (/[\n\r\t]/.test(valor)) return true;
  if (/^[-?:,\[\]{}#&*!|>'"%@`]/.test(valor)) return true;
  if (/[:#]\s/.test(valor)) return true;
  if (PALAVRAS_RESERVADAS.has(valor.toLowerCase())) return true;
  if (/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(valor)) return true;
  return false;
}

function escalar(valor: YamlValor): string {
  if (valor === null) return "null";
  if (typeof valor === "number" || typeof valor === "boolean") return String(valor);
  const texto = String(valor);
  return precisaAspas(texto) ? JSON.stringify(texto) : texto;
}

function chaveYaml(chave: string): string {
  return precisaAspas(chave) ? JSON.stringify(chave) : chave;
}

function linhasDeObjeto(obj: { [chave: string]: YamlValor }, indentacao: number): string[] {
  const linhas: string[] = [];
  for (const [chave, valor] of Object.entries(obj)) {
    if (valor === undefined) continue;
    const prefixo = `${" ".repeat(indentacao)}${chaveYaml(chave)}:`;
    if (Array.isArray(valor)) {
      if (valor.length === 0) {
        linhas.push(`${prefixo} []`);
      } else {
        linhas.push(prefixo);
        linhas.push(...linhasDeArray(valor, indentacao + 2));
      }
    } else if (valor !== null && typeof valor === "object") {
      if (Object.keys(valor).length === 0) {
        linhas.push(`${prefixo} {}`);
      } else {
        linhas.push(prefixo);
        linhas.push(...linhasDeObjeto(valor, indentacao + 2));
      }
    } else if (typeof valor === "string" && valor.includes("\n")) {
      linhas.push(`${prefixo} ${valor.endsWith("\n") ? "|" : "|-"}`);
      for (const linha of valor.replace(/\n$/, "").split("\n")) {
        linhas.push(`${" ".repeat(indentacao + 2)}${linha}`);
      }
    } else {
      linhas.push(`${prefixo} ${escalar(valor)}`);
    }
  }
  return linhas;
}

function linhasDeArray(arr: YamlValor[], indentacao: number): string[] {
  const linhas: string[] = [];
  for (const item of arr) {
    const espaco = " ".repeat(indentacao);
    if (Array.isArray(item)) {
      if (item.length === 0) {
        linhas.push(`${espaco}- []`);
      } else {
        linhas.push(`${espaco}-`);
        linhas.push(...linhasDeArray(item, indentacao + 2));
      }
    } else if (item !== null && typeof item === "object") {
      const obj = item as { [chave: string]: YamlValor };
      if (Object.keys(obj).length === 0) {
        linhas.push(`${espaco}- {}`);
        continue;
      }
      const bloco = linhasDeObjeto(obj, indentacao + 2);
      linhas.push(`${espaco}- ${bloco[0].slice(indentacao + 2)}`);
      linhas.push(...bloco.slice(1));
    } else {
      linhas.push(`${espaco}- ${escalar(item)}`);
    }
  }
  return linhas;
}

export function serializarOpenApi(documento: { [chave: string]: YamlValor }): string {
  return `${linhasDeObjeto(documento, 0).join("\n")}\n`;
}

/** Remove chaves `undefined` para o serializador nunca receber valor invalido. */
function limpar(valor: unknown): YamlValor {
  if (valor === null || valor === undefined) return null;
  if (Array.isArray(valor)) return valor.map(limpar);
  if (typeof valor === "object") {
    const saida: { [chave: string]: YamlValor } = {};
    for (const [chave, filho] of Object.entries(valor as Record<string, unknown>)) {
      if (filho !== undefined) saida[chave] = limpar(filho);
    }
    return saida;
  }
  return valor as YamlValor;
}

const DESCRICAO_ERRO_VALIDACAO: YamlValor = {
  type: "object",
  description: "Formato unico de erro da camada de contrato (HTTP 422).",
  required: ["error", "meta"],
  properties: {
    error: {
      type: "object",
      required: ["code", "message", "fields"],
      properties: {
        code: {
          type: "string",
          description:
            "VALIDATION_FAILED, INVALID_JSON, UNSUPPORTED_VERSION, UNAUTHORIZED, RATE_LIMITED, GEO_BUDGET_EXCEEDED, FORBIDDEN, INVALID_REQUEST ou INTERNAL_ERROR.",
        },
        message: { type: "string" },
        fields: {
          type: "array",
          items: {
            type: "object",
            required: ["field", "message", "code"],
            properties: {
              field: { type: "string" },
              message: { type: "string" },
              code: { type: "string" },
            },
          },
        },
      },
    },
    meta: {
      type: "object",
      required: ["contractVersion", "timestamp"],
      properties: {
        contractVersion: { type: "string", enum: [...SUPPORTED_VERSIONS] },
        timestamp: { type: "string", format: "date-time" },
        deprecation: {
          type: "object",
          description: "Presente somente quando a versao usada esta descontinuada.",
          properties: {
            version: { type: "string", enum: [...SUPPORTED_VERSIONS] },
            deprecated: { type: "boolean" },
            message: { type: "string" },
            sunsetDate: { type: "string" },
            recommendedVersion: { type: "string", enum: [...SUPPORTED_VERSIONS] },
            migrationGuide: { type: "string" },
          },
        },
      },
    },
  },
};

const DESCRICAO_CONTRATO: YamlValor = {
  type: "object",
  description: "Resposta de GET /functions/v1/<edge>?contract=schema.",
  required: [
    "contract",
    "default",
    "recommended",
    "supported",
    "deprecated",
    "versions",
    "migrationGuide",
  ],
  properties: {
    contract: { type: "string" },
    default: { type: "string", enum: [...SUPPORTED_VERSIONS] },
    recommended: { type: "string", enum: [...SUPPORTED_VERSIONS] },
    supported: { type: "array", items: { type: "string", enum: [...SUPPORTED_VERSIONS] } },
    deprecated: { type: "array", items: { type: "string", enum: [...SUPPORTED_VERSIONS] } },
    versions: {
      type: "object",
      additionalProperties: {
        type: "object",
        required: ["deprecated", "sunsetDate", "jsonSchema"],
        properties: {
          deprecated: { type: "boolean" },
          sunsetDate: { type: ["string", "null"] },
          jsonSchema: { type: "object", additionalProperties: true },
        },
      },
    },
    migrationGuide: { type: "string" },
  },
};

const ERRO_CONTRATO_DESCONHECIDO: YamlValor = {
  type: "object",
  required: ["error"],
  properties: {
    error: {
      type: "object",
      required: ["code", "message", "fields"],
      properties: {
        code: { type: "string", const: "UNKNOWN_CONTRACT" },
        message: { type: "string" },
        fields: { type: "array", items: { type: "string" } },
      },
    },
  },
};

const PARAMETRO_VERSAO_SCHEMA: YamlValor = {
  type: "string",
  enum: [...SUPPORTED_VERSIONS],
  default: DEFAULT_VERSION,
};

function parametrosDeVersao(): YamlValor[] {
  return [
    { $ref: "#/components/parameters/ContractVersionHeader" },
    { $ref: "#/components/parameters/ContractVersionQueryV" },
    { $ref: "#/components/parameters/ContractVersionQueryVersion" },
  ];
}

function operacaoPost(
  nome: ContractName,
  resumoVersoes: string,
  corpoOpcional: boolean,
): YamlValor {
  return {
    operationId: `${nome}__post`,
    summary: `Envia payload para a Edge Function ${nome}`,
    description: [
      `Recebe o payload da Edge Function \`${nome}\` em JSON.`,
      `Versoes aceitas: ${resumoVersoes}.`,
      corpoOpcional ? "Corpo opcional: `{}` e valido." : "Corpo obrigatorio.",
      "A versao e resolvida por `x-contract-version`, depois `?v=`/`?version=`, depois `v1`.",
      "Autenticacao e efeitos variam por Edge Function; ver `docs/API_CONTRACTS.md` e `docs/API_REFERENCE.md`.",
    ].join(" "),
    tags: ["edge-functions"],
    parameters: parametrosDeVersao(),
    requestBody: {
      required: !corpoOpcional,
      content: {
        "application/json": {
          schema: {
            anyOf: SUPPORTED_VERSIONS.map((versao) => ({
              $ref: `#/components/schemas/${nome}_${versao}`,
            })),
          },
        },
      },
    },
    responses: {
      "200": {
        description: "Resposta da Edge Function (formato varia conforme a implementacao).",
        content: {
          "application/json": {
            schema: { type: "object", additionalProperties: true },
          },
        },
      },
      "422": {
        description: "Payload invalido — formato unico de erro (code, message, fields).",
        content: {
          "application/json": {
            schema: { $ref: "#/components/schemas/ContractValidationError" },
          },
        },
      },
    },
  };
}

function operacaoDescoberta(nome: ContractName): YamlValor {
  return {
    operationId: `${nome}__schema`,
    summary: `Descobre o contrato de ${nome} (JSON Schema por versao)`,
    description:
      "Rota publica de descoberta: devolve o JSON Schema de cada versao aceita, sem dado de negocio e sem exigir JWT (Cache-Control: public, max-age=300).",
    tags: ["descoberta"],
    parameters: [
      {
        name: "contract",
        in: "query",
        required: true,
        description: "Valor fixo `schema`.",
        schema: { type: "string", const: "schema" },
      },
    ],
    responses: {
      "200": {
        description: "Descricao do contrato com JSON Schema por versao.",
        content: {
          "application/json": {
            schema: { $ref: "#/components/schemas/ContractDescription" },
          },
        },
      },
      "404": {
        description: "Edge sem contrato registrado (UNKNOWN_CONTRACT).",
        content: {
          "application/json": {
            schema: { $ref: "#/components/schemas/UnknownContractError" },
          },
        },
      },
    },
  };
}

/** Verdadeiro quando o `index.ts` da edge chama `contractSchemaResponse`. */
export function expoeDescoberta(nome: ContractName): boolean {
  try {
    const fonte = readFileSync(
      new URL(`../../supabase/functions/${nome}/index.ts`, import.meta.url),
      "utf8",
    );
    return fonte.includes("contractSchemaResponse");
  } catch {
    return false;
  }
}

export function gerarDocumentoOpenApi(): { [chave: string]: YamlValor } {
  const nomes = Object.keys(CONTRACT_REGISTRY).sort() as ContractName[];
  const paths: { [chave: string]: YamlValor } = {};
  const schemas: { [chave: string]: YamlValor } = {
    ContractValidationError: DESCRICAO_ERRO_VALIDACAO,
    ContractDescription: DESCRICAO_CONTRATO,
    UnknownContractError: ERRO_CONTRATO_DESCONHECIDO,
  };
  const semDescoberta: ContractName[] = [];

  for (const nome of nomes) {
    const descricao = describeContract(nome);
    if (!descricao) continue;
    for (const versao of SUPPORTED_VERSIONS) {
      schemas[`${nome}_${versao}`] = limpar(descricao.versions[versao].jsonSchema);
    }
    const resumoVersoes = SUPPORTED_VERSIONS.map((versao) => {
      const info = descricao.versions[versao];
      if (info.deprecated) {
        return `${versao} descontinuada (sunset ${info.sunsetDate ?? "a definir"})`;
      }
      return `${versao} ativa${versao === RECOMMENDED_VERSION ? " (recomendada)" : ""}`;
    }).join("; ");
    const corpoOpcional = OPTIONAL_BODY_CONTRACTS.includes(nome);
    const post = operacaoPost(nome, resumoVersoes, corpoOpcional);
    if (expoeDescoberta(nome)) {
      paths[`/functions/v1/${nome}`] = { get: operacaoDescoberta(nome), post };
    } else {
      semDescoberta.push(nome);
      paths[`/functions/v1/${nome}`] = { post };
    }
  }

  const descricaoDescoberta = semDescoberta.length === 0
    ? `Todas as ${nomes.length} edges do registro tambem expõem \`GET /functions/v1/<nome>?contract=schema\`.`
    : `\`GET /functions/v1/<nome>?contract=schema\` esta documentado nas edges cujo \`index.ts\` chama \`contractSchemaResponse\` (${nomes.length - semDescoberta.length} de ${nomes.length}); ainda sem a rota: ${semDescoberta.join(", ")}.`;

  return {
    openapi: "3.1.0",
    info: {
      title: "Lalamove Guardian — API das Edge Functions",
      version: "1.0.0",
      description: [
        "Contrato de payload das Edge Functions do Lalamove V2, gerado automaticamente a partir de `supabase/functions/_shared/schemas.ts` (`CONTRACT_REGISTRY`) e `_shared/describe.ts` (`zodToJsonSchema`). Nao edite a mao: altere os esquemas Zod e rode `deno run --allow-read --allow-env --allow-write scripts/contratos/gerar-openapi.ts`.",
        `Cada Edge Function e chamada em \`POST /functions/v1/<nome>\` com JSON. Versoes suportadas: ${SUPPORTED_VERSIONS.join(", ")}; padrao \`${DEFAULT_VERSION}\`, recomendada \`${RECOMMENDED_VERSION}\`. A versao vem do header \`x-contract-version\` ou das queries \`v\`/\`version\`.`,
        "Erro de validacao responde 422 no formato unico (`ContractValidationError`). Edges com corpo opcional aceitam `{}`.",
        descricaoDescoberta,
        "Autenticacao varia por Edge Function (JWT de usuario, `service_role`, assinatura HMAC de webhook ou rota publica de descoberta); ver `docs/API_CONTRACTS.md` e `docs/API_REFERENCE.md`.",
        "Edges fora do `CONTRACT_REGISTRY` nao aceitam payload de negocio (webhooks de corpo livre, cron sem corpo, retorno OAuth) e ficam fora desta especificacao.",
      ].join("\n\n"),
    },
    servers: [
      {
        url: "https://{projectRef}.supabase.co",
        description: "Projeto Supabase do Lalamove V2",
        variables: {
          projectRef: {
            default: "project-ref",
            description: "ref do projeto Supabase (SUPABASE_URL)",
          },
        },
      },
    ],
    tags: [
      { name: "edge-functions", description: "Chamada das Edge Functions com contrato de payload" },
      { name: "descoberta", description: "Rota publica GET ?contract=schema" },
    ],
    paths,
    components: {
      parameters: {
        ContractVersionHeader: {
          name: "x-contract-version",
          in: "header",
          required: false,
          description:
            "Versao do contrato (`v1` ou `v2`; aceita `1`, `V2` etc. de forma tolerante). Tem precedencia sobre a query.",
          schema: PARAMETRO_VERSAO_SCHEMA,
        },
        ContractVersionQueryV: {
          name: "v",
          in: "query",
          required: false,
          description: "Alias de `x-contract-version` na query string.",
          schema: PARAMETRO_VERSAO_SCHEMA,
        },
        ContractVersionQueryVersion: {
          name: "version",
          in: "query",
          required: false,
          description: "Alias de `x-contract-version` na query string (equivalente a `v`).",
          schema: PARAMETRO_VERSAO_SCHEMA,
        },
      },
      schemas,
    },
  };
}

export function serializar(): string {
  return serializarOpenApi(gerarDocumentoOpenApi());
}

if (import.meta.main) {
  const conteudo = serializar();
  const checar = Deno.args.includes("--check");
  if (checar) {
    const atual = await Deno.readTextFile(DESTINO).catch(() => "");
    if (atual !== conteudo) {
      console.error(
        "OpenAPI das edges desatualizado: rode `deno run --allow-read --allow-env --allow-write scripts/contratos/gerar-openapi.ts`.",
      );
      Deno.exit(1);
    }
    console.warn("OpenAPI das edges em dia.");
  } else {
    await Deno.writeTextFile(DESTINO, conteudo);
    console.warn(`OpenAPI das edges gravado em ${DESTINO.pathname}`);
  }
}