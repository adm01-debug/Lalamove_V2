import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.89.0";
import { requireRole } from "../_shared/auth.ts";
import {
  errorResponse,
  parseJsonBody,
  resolveContractVersion,
  jsonResponse,
  buildErrorBody,
  errorCodeForStatus,
  ERROR_CODES,
  validateContract,
  type ContractFieldError,
  type ContractVersion,
} from "../_shared/contract.ts";
import { getSchema } from "../_shared/schemas.ts";
import { trackContractUsage } from "../_shared/telemetry.ts";

import { corsFor } from "../_shared/cors.ts";
import { contractSchemaResponse } from "../_shared/describe.ts";

/**
 * Tabelas que existem no banco externo de produto (projeto doufsxqlfjyuvxuezpln)
 * e as colunas reais de cada uma.
 *
 * O endpoint foi escrito contra um schema genérico (address/city/state/zip_code
 * em todas as tabelas). O PostgREST devolve erro para coluna inexistente, então
 * cada `select`/filtro com esse schema derrubava a ação inteira em 500 e a busca
 * de endereço nunca devolvia nada. No banco real `customers`, `carriers` e
 * `contacts` não existem, `companies` só tem marca e nome, e endereço existe
 * apenas em `suppliers` (sede) e `supplier_branches` (filial/CD).
 */
interface ExternalTableConfig {
  /** Tabela do espelho do Singu dentro do banco do Lalamove. */
  table: string;
  /** Colunas reais da tabela, usadas em `select` e nos filtros `ilike`. */
  fields: string[];
  /** Colunas de texto pesquisáveis. */
  searchFields: string[];
  /** Campos que compõem o endereço completo, na ordem de exibição. */
  addressFields: string[];
}

/**
 * Cadastros espelhados do Singu_V2 (ver `singu-sync` e
 * `20261214090000_espelho_cadastros_singu.sql`).
 *
 * As tabelas `ext_*` ficam no proprio banco do Lalamove, entao nao existe mais
 * dependencia de `EXTERNAL_SUPABASE_URL`: a edge lia o banco de produto
 * (Promo) e por isso `customers`, `carriers` e `contacts` respondiam como
 * indisponiveis mesmo com dados no Singu.
 */
const EXTERNAL_TABLES: Record<string, ExternalTableConfig | undefined> = {
  companies: {
    table: "ext_empresas",
    fields: ["id", "nome", "razao_social", "cnpj", "website", "ramo_atividade", "status", "is_customer", "is_supplier", "is_carrier", "sincronizado_em"],
    searchFields: ["nome", "razao_social", "cnpj"],
    addressFields: [],
  },
  customers: {
    table: "vw_cadastros_externos",
    fields: ["id", "name", "trading_name", "razao_social", "cnpj", "website", "ramo_atividade", "status", "contact_name", "phone", "email", "city"],
    searchFields: ["name", "trading_name", "razao_social", "cnpj"],
    addressFields: ["city"],
  },
  suppliers: {
    table: "vw_cadastros_externos",
    fields: ["id", "name", "trading_name", "razao_social", "cnpj", "phone", "email", "categoria", "tipo_fornecedor", "prazo_entrega_medio", "tem_integracao"],
    searchFields: ["name", "trading_name", "razao_social", "cnpj", "categoria"],
    addressFields: ["city"],
  },
  carriers: {
    table: "vw_cadastros_externos",
    fields: ["id", "name", "trading_name", "razao_social", "cnpj", "phone", "email", "city", "tipo_transporte", "tipo_frete", "estados_atendidos", "cidades_atendidas", "transportadora_validada"],
    searchFields: ["name", "trading_name", "razao_social", "cnpj", "tipo_transporte"],
    addressFields: ["city"],
  },
  contacts: {
    table: "ext_contatos",
    fields: ["id", "empresa_id", "nome", "cargo", "departamento", "email", "telefone", "whatsapp"],
    searchFields: ["nome", "cargo", "departamento", "email"],
    addressFields: [],
  },
  /**
   * Colaboradores da propria Promo Brindes. Vem do Departamento_Pessoal_V3
   * (ver `dp-sync` e `20261215090000_espelho_colaboradores_dp.sql`) — o
   * Lalamove nao cadastra pessoa, so le o espelho.
   */
  employees: {
    table: "vw_colaboradores",
    fields: ["id", "nome_exibicao", "nome_social", "cargo", "departamento", "cbo", "email", "celular", "status", "data_admissao", "data_demissao", "foto_url"],
    searchFields: ["nome_exibicao", "cargo", "departamento", "email"],
    addressFields: [],
  },
};

/** Papel correspondente na view, usado quando a tabela logica e a view. */
const VIEW_ROLE: Record<string, string> = {
  customers: "customer",
  suppliers: "supplier",
  carriers: "carrier",
};

/**
 * Toda falha sai no envelope unico do contrato (code/message/fields), igual ao
 * 422 da validacao e ao 500 do `catch`: antes cada 400 daqui saia como
 * `{ error: "texto" }`, formato que o front (`parseEdgeError`) nao le.
 */
function erro(
  req: Request,
  message: string,
  status: number,
  version: ContractVersion,
  fields: ContractFieldError[] = [],
): Response {
  return jsonResponse(
    buildErrorBody(errorCodeForStatus(status), message, fields, version),
    status,
    { ...corsFor(req), 'Content-Type': 'application/json' },
    version,
  );
}

serve(async (req) => {
  const contractRes = contractSchemaResponse(req, "external-companies");
  if (contractRes) return contractRes;
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsFor(req) });
  }

  // D-2.10 / G-14: a unica tela destes dados e `/external-data`, que exige
  // `manager` com MFA (App.tsx:216). Aceitar `operator` aqui deixava um perfil
  // sem acesso a tela puxar os mesmos dados pela API.
  const authCheck = await requireRole(
    req,
    ['admin', 'manager'],
    corsFor(req),
    { requireMfa: true },
  );
  if (authCheck.error) return authCheck.error;

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  );

  // Mesmo motivo de `check-driver-alerts`: o `catch` devolve o erro no
  // formato unico com `x-contract-version`, entao a versao nasce fora do `try`.
  const contractVersion = resolveContractVersion(req);

  try {
    // Contrato de entrada (422 no formato único + versão v1/v2).
    trackContractUsage("external-companies", contractVersion);
    const parsedBody = await parseJsonBody(req, contractVersion);
    if (!parsedBody.ok) return errorResponse(parsedBody, corsFor(req));
    const contract = validateContract(
      getSchema("external-companies", contractVersion),
      parsedBody.value,
      contractVersion,
    );
    if (!contract.ok) return errorResponse(contract, corsFor(req));

    const { action, ...params } = contract.data as { action: string } & Record<string, any>;

    const ALLOWED_TABLES = ['companies', 'customers', 'suppliers', 'carriers', 'contacts', 'supplier_branches', 'employees'] as const;
    type AllowedTable = typeof ALLOWED_TABLES[number];

    switch (action) {
      case 'list': {
        const { table = 'companies', search, limit = 50, offset = 0 } = params;

        if (!ALLOWED_TABLES.includes(table as AllowedTable)) {
          return erro(req, `Invalid table. Allowed: ${ALLOWED_TABLES.join(', ')}`, 400, resolveContractVersion(req));
        }

        const listConfig = EXTERNAL_TABLES[table];
        // Tabela do contrato sem espelho no Singu: lista vazia em vez de 500.
        if (!listConfig) {
          return jsonResponse({ data: [], count: 0, table, unavailable: true }, 200, { ...corsFor(req), 'Content-Type': 'application/json' }, contractVersion);
        }
        let query = supabase
          .from(listConfig.table)
          .select(listConfig.fields.join(', '), { count: 'exact' })
          .range(offset, offset + limit - 1)
          .order('id', { ascending: true });

        // A view mistura os tres papeis; sem o filtro a aba "Fornecedores"
        // listaria clientes e transportadoras junto.
        const role = VIEW_ROLE[table];
        if (role) query = query.contains('papeis', [role]);

        if (search) {
          query = query.or(buildSearchFilter(listConfig, search));
        }

        const { data, error, count } = await query;
        if (error) throw error;

        return jsonResponse({ data: (data ?? []).map(normalizeRow), count, table }, 200, { ...corsFor(req), 'Content-Type': 'application/json' }, contractVersion);
      }

      case 'get': {
        const { table = 'companies', id } = params;

        if (!ALLOWED_TABLES.includes(table as AllowedTable)) {
          return erro(req, `Invalid table. Allowed: ${ALLOWED_TABLES.join(', ')}`, 400, resolveContractVersion(req));
        }

        if (!id) {
          return erro(req, 'Missing required parameter: id', 400, resolveContractVersion(req));
        }

        const getConfig = EXTERNAL_TABLES[table];
        if (!getConfig) {
          return jsonResponse({ data: null, unavailable: true }, 200, { ...corsFor(req), 'Content-Type': 'application/json' }, contractVersion);
        }
        const { data, error } = await supabase
          .from(getConfig.table)
          .select(getConfig.fields.join(', '))
          .eq('id', id)
          .single();

        if (error) throw error;

        return jsonResponse({ data: normalizeRow(data) }, 200, { ...corsFor(req), 'Content-Type': 'application/json' }, contractVersion);
      }

      case 'search_address': {
        // O Singu nao tem endereco por empresa/contato (so as extensoes de
        // transportadora guardam UF/cidade). A busca devolve as cidades
        // atendidas pelas transportadoras espelhadas.
        const { search, limit = 20 } = params;

        if (!search || search.length < 2) {
          return jsonResponse({ results: [] }, 200, { ...corsFor(req), 'Content-Type': 'application/json' }, contractVersion);
        }

        const terms = tokenizeSearch(search);
        const { data: carriers } = (await supabase
          .from('vw_cadastros_externos')
          .select('id, name, cnpj, city, estados_atendidos, cidades_atendidas, tipo_transporte, tipo_frete')
          .contains('papeis', ['carrier'])
          .limit(SEARCH_SCAN_LIMIT)) as { data: any[] | null };

        const results: any[] = [];
        for (const carrier of carriers ?? []) {
          const places = [
            ...(carrier.estados_atendidos ?? []),
            ...(carrier.cidades_atendidas ?? []),
            carrier.city,
          ].filter((place): place is string => typeof place === 'string' && place.length > 0);
          if (!matchesAllTerms({ places: places.join(' ') }, ['places'], terms)) continue;
          results.push({
            ...carrier,
            source_table: 'carriers',
            display_name: carrier.name,
            full_address: places.join(', '),
          });
          if (results.length >= limit) break;
        }

        return jsonResponse({ results }, 200, { ...corsFor(req), 'Content-Type': 'application/json' }, contractVersion);
      }

      // Resgate da lote edge/front (branch claude/fix-lote-edge-front-261217-2145):
      // a tela de dados externos precisa listar as colunas reais da tabela, e a
      // unica forma sem expor o banco era esta acao. Devolve so os nomes das
      // colunas e ate 3 linhas de amostra.
      case 'schema': {
        const { table = 'companies' } = params;

        if (!ALLOWED_TABLES.includes(table as AllowedTable)) {
          return erro(
            req,
            `Invalid table. Allowed: ${ALLOWED_TABLES.join(', ')}`,
            400,
            contractVersion,
          );
        }

        const { data, error } = await supabase
          .from(EXTERNAL_TABLES[table]?.table ?? 'ext_empresas')
          .select('*')
          .limit(3);

        if (error) throw error;

        const columns = data && data.length > 0 ? Object.keys(data[0]) : [];
        return jsonResponse({ columns, sample: data, table }, 200, { ...corsFor(req), 'Content-Type': 'application/json' }, contractVersion);
      }

      case 'stats': {
        const counts: Record<string, number> = {};
        const unavailable: string[] = [];

        for (const table of ALLOWED_TABLES) {
          const config = EXTERNAL_TABLES[table];
          if (!config) {
            counts[table] = 0;
            unavailable.push(table);
            continue;
          }
          let query = supabase.from(config.table).select('*', { count: 'exact', head: true });
          const role = VIEW_ROLE[table];
          if (role) query = query.contains('papeis', [role]);
          const { count, error } = await query;
          if (error) {
            unavailable.push(table);
            continue;
          }
          counts[table] = count ?? 0;
        }

        return jsonResponse({ counts, unavailable }, 200, { ...corsFor(req), 'Content-Type': 'application/json' }, contractVersion);
      }

      default:
        // A lista de acoes aceitas (antes `available`) continua no corpo, agora
        // dentro de `fields`, para o cliente nao perder essa informacao.
        return erro(req, 'Invalid action', 400, resolveContractVersion(req), [
          {
            field: 'action',
            message: ['list', 'get', 'search_address', 'schema', 'stats'].join(', '),
            code: 'available',
          },
        ]);
    }
  } catch (error) {
    console.error('External companies error:', error);
    // Etapa 36: a mensagem interna fica no console acima; o cliente recebe
    // só o código estável.
    return jsonResponse(
      buildErrorBody(ERROR_CODES.INTERNAL_ERROR, 'Erro interno ao consultar empresas externas', [], contractVersion),
      500,
      { ...corsFor(req), 'Content-Type': 'application/json' },
      contractVersion,
    );
  }
});

// Escapa um termo de busca para uso em filtros `ilike` do PostgREST.
// PostgREST interpreta `,`, `(`, `)`, `.` e `%` como operadores/estrutura no
// filtro `.or(...)`. Sem escapar, um termo como `a,b)c` quebra o filtro ou
// injeta uma condição arbitrária. Remove os caracteres com significado no DSL.
function escapeIlike(value: string): string {
  return value.replace(/[,().%\\]/g, '');
}

function buildSearchFilter(config: ExternalTableConfig, search: string): string {
  const term = `%${escapeIlike(search)}%`;
  return config.searchFields.map((field) => `${field}.ilike.${term}`).join(',');
}

// Teto da varredura tolerante a acento (ver search_address). As duas tabelas
// com endereco somam poucas dezenas de linhas; o teto so evita surpresa se o
// cadastro crescer muito.
const SEARCH_SCAN_LIMIT = 500;

// `ilike` do Postgres compara bytes, entao "SÃO TOMÉ" nao casa com "sao tome".
// normalizeText derruba acento e caixa para a comparacao em memoria.
function normalizeText(value: unknown): string {
  return typeof value === 'string'
    ? value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    : '';
}

function tokenizeSearch(search: string): string[] {
  return normalizeText(search).split(/\s+/).filter((term) => term.length > 0);
}

// Todos os termos precisam aparecer, em qualquer campo e em qualquer ordem:
// "sao tome" acha "Rua Sao Tome, 119 - Vila Olimpia, Sao Paulo/SP".
function matchesAllTerms(
  record: Record<string, unknown>,
  fields: string[],
  terms: string[],
): boolean {
  const haystack = normalizeText(fields.map((field) => record[field]).join(' '));
  return terms.every((term) => haystack.includes(term));
}

// A UI do painel consome `state` (ExternalRecord); o banco de produto chama a
// coluna de `state_uf`, então a UF chegaria vazia e a coluna Cidade/UF ficaria "—".
function normalizeRow(row: any): any {
  if (!row) return row;
  const patch: Record<string, unknown> = {};
  if (row.state === undefined && row.state_uf !== undefined) patch.state = row.state_uf;
  // Filiais nomeiam a linha em `branch_name`; a tabela do painel e o
  // autocomplete de endereco leem `name`.
  if (row.name === undefined && typeof row.branch_name === 'string') patch.name = row.branch_name;
  return Object.keys(patch).length ? { ...row, ...patch } : row;
}

function formatAddress(record: Record<string, unknown>, fields: string[]): string {
  return fields
    .map((field) => record[field])
    .filter((part): part is string => typeof part === 'string' && part.length > 0)
    .join(', ');
}
