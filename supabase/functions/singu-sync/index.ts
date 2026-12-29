import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.89.0";
import { requireRole } from "../_shared/auth.ts";
import { corsFor } from "../_shared/cors.ts";
import {
  buildErrorBody,
  errorCodeForStatus,
  errorResponse,
  jsonResponse,
  parseJsonBody,
  resolveContractVersion,
  validateContract,
} from "../_shared/contract.ts";
import { getSchema } from "../_shared/schemas.ts";
import { trackContractUsage } from "../_shared/telemetry.ts";
import { contractSchemaResponse } from "../_shared/describe.ts";
import { comPrazo, TIMEOUT_MEDIO_MS } from "../_shared/httpTimeout.ts";

/** Leitura paginada no banco de origem com prazo por pagina. */
const fetchComPrazo = comPrazo(fetch, TIMEOUT_MEDIO_MS);

/**
 * Espelha os cadastros do Singu_V2 (empresas, contatos, transportadoras e
 * fornecedores) nas tabelas `ext_*` do Lalamove.
 *
 * O Singu e a fonte unica. Este endpoint nunca grava la, so le e copia —
 * e o Lalamove nunca edita `ext_*` pela aplicacao (RLS so libera SELECT).
 *
 * Variaveis esperadas no projeto Lalamove:
 *   SINGU_SUPABASE_URL                https://pgxfvjmuubtbowutlide.supabase.co
 *   SINGU_SUPABASE_SECRET_KEY         chave secreta do projeto Singu
 * Aceita tambem o nome legado SINGU_SUPABASE_SERVICE_ROLE_KEY.
 * Sem elas, a acao responde 503 explicito em vez de sincronizar vazio.
 */

const PAGE = 1000;
/** Paginas lidas em paralelo na origem. */
const CONCORRENCIA = 8;
/** Linhas por upsert no destino. */
const LOTE = 1000;

interface EmpresaRow {
  id: string;
  nome_crm: string | null;
  razao_social: string | null;
  nome_fantasia: string | null;
  cnpj: string | null;
  website: string | null;
  ramo_atividade: string | null;
  status: string | null;
  is_customer: boolean | null;
  is_supplier: boolean | null;
  is_carrier: boolean | null;
  updated_at: string | null;
  deleted_at: string | null;
}

interface ContatoRow {
  id: string;
  company_id: string | null;
  first_name: string | null;
  last_name: string | null;
  full_name: string | null;
  cargo: string | null;
  departamento: string | null;
  email: string | null;
  phone: string | null;
  whatsapp: string | null;
  updated_at: string | null;
  deleted_at: string | null;
}

interface CarrierRow {
  company_id: string;
  tipo_transporte: string | null;
  tipo_frete: string | null;
  estados_atendidos: string[] | null;
  cidades_atendidas: string[] | null;
  transportadora_validada: boolean | null;
  tabela_frete: unknown;
}

interface SupplierRow {
  company_id: string;
  categoria: string | null;
  tipo_fornecedor: string | null;
  produtos: string[] | null;
  prazo_entrega_medio: number | null;
  tem_integracao: boolean | null;
}

function json(req: Request, body: unknown, status = 200) {
  // Etapa 35: o 200 também leva `x-contract-version`.
  return jsonResponse(body, status, corsFor(req), resolveContractVersion(req));
}

/**
 * Toda falha sai no envelope unico do contrato (code/message/fields), igual ao
 * 422 da validacao: antes cada status daqui saia como `{ error, code }`. O code
 * proprio da edge (`SINGU_*`) nao existe em ERROR_CODES e segue em `fields`,
 * para nao perder informacao.
 */
function erro(req: Request, message: string, status: number, code: string): Response {
  return json(
    req,
    buildErrorBody(
      errorCodeForStatus(status),
      message,
      [{ field: "code", message: code, code: "detail" }],
      resolveContractVersion(req),
    ),
    status,
  );
}

/** Primeiro nome nao vazio, porque `nome_crm` tem registros em branco. */
function nomeEmpresa(row: EmpresaRow): string {
  for (const value of [row.nome_crm, row.nome_fantasia, row.razao_social]) {
    const trimmed = (value ?? "").trim();
    if (trimmed) return trimmed;
  }
  return "Empresa sem nome";
}

function nomeContato(row: ContatoRow): string {
  const parts = [row.first_name, row.last_name].map((p) => (p ?? "").trim()).filter(Boolean);
  const joined = parts.join(" ");
  return joined || (row.full_name ?? "").trim() || "Contato sem nome";
}

/**
 * Le a tabela inteira paginada, ignorando as linhas com soft delete.
 *
 * `deleted_at` so existe em `companies` e `contacts`; `carriers` e
 * `suppliers` nao tem a coluna e o filtro fixo derrubava a sincronizacao
 * inteira com 42703 (nenhuma tabela era gravada).
 */
async function fetchAll<T>(
  url: string,
  key: string,
  table: string,
  select: string,
  softDelete = true,
): Promise<T[]> {
  const out: T[] = [];
  const filtro = softDelete ? "&deleted_at=is.null" : "";
  const pagina = async (from: number): Promise<T[]> => {
    const query = `${url}/rest/v1/${table}?select=${select}${filtro}&order=id&limit=${PAGE}&offset=${from}`;
    // Etapa 183/B-EDGE-27: uma pagina travada prendia as CONCORRENCIA do lote.
    const res = await fetchComPrazo(query, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
    });
    if (!res.ok) {
      throw new Error(`${table}: ${res.status} ${await res.text()}`);
    }
    return (await res.json()) as T[];
  };
  // Paginas em paralelo: `companies` tem 57 mil linhas e uma a uma a leitura
  // sozinha ja consumia metade do tempo maximo da edge.
  for (let lote = 0; ; lote += CONCORRENCIA) {
    const offsets = Array.from({ length: CONCORRENCIA }, (_, i) => (lote + i) * PAGE);
    const paginas = await Promise.all(offsets.map(pagina));
    for (const page of paginas) out.push(...page);
    if (paginas.some((page) => page.length < PAGE)) return out;
  }
}

/**
 * Upsert de um passo do espelho. A chamada de tabela vai por literal em cada
 * passo, de proposito: scripts/ci/gerar-matriz-edge-tabela.mjs so enxerga a
 * chamada com string literal; com o nome vindo de variavel a edge ficaria sem
 * tabela na matriz.
 */
async function gravar<Row>(
  // deno-lint-ignore no-explicit-any -- o builder do supabase-js nao e generico por tabela aqui.
  tabela: any,
  nome: string,
  rows: Row[],
  chave: string,
  resultado: Record<string, number>,
): Promise<void> {
  if (!rows.length) {
    resultado[nome] = 0;
    return;
  }
  // Lotes curtos: 57 mil empresas num POST só montavam 24 MB e o Postgres
  // cancelavam com 57014 (statement timeout do PostgREST) em ~47 s.
  for (let i = 0; i < rows.length; i += LOTE) {
    const { error } = await tabela.upsert(rows.slice(i, i + LOTE) as never, { onConflict: chave });
    if (error) throw new Error(`${nome}: ${error.message}`);
  }
  resultado[nome] = rows.length;
}

serve(async (req) => {
  const contractRes = contractSchemaResponse(req, "singu-sync");
  if (contractRes) return contractRes;
  if (req.method === "OPTIONS") return new Response(null, { headers: corsFor(req) });

  const authCheck = await requireRole(req, ["admin", "manager"]);
  if (authCheck.error) return authCheck.error;

  // Contrato de entrada DEPOIS do gate de papel: quem nao tem papel recebe
  // 401/403 e nao descobre o formato do payload (mesma ordem de `geo-admin`).
  const contractVersion = resolveContractVersion(req);
  trackContractUsage("singu-sync", contractVersion);
  const parsedBody = await parseJsonBody(req, contractVersion);
  if (!parsedBody.ok) return errorResponse(parsedBody, corsFor(req));
  const contract = validateContract(
    getSchema("singu-sync", contractVersion),
    parsedBody.value,
    contractVersion,
  );
  if (!contract.ok) return errorResponse(contract, corsFor(req));

  const singuUrl = (Deno.env.get("SINGU_SUPABASE_URL") ?? "").replace(/\/$/, "");
  const singuKey = Deno.env.get("SINGU_SUPABASE_SECRET_KEY") ??
    Deno.env.get("SINGU_SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (!singuUrl || !singuKey) {
    return erro(req, "Sincronizacao do Singu nao configurada", 503, "SINGU_NOT_CONFIGURED");
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  try {
    const [empresas, contatos, carriers, suppliers] = await Promise.all([
      fetchAll<EmpresaRow>(
        singuUrl,
        singuKey,
        "companies",
        "id,nome_crm,razao_social,nome_fantasia,cnpj,website,ramo_atividade,status,is_customer,is_supplier,is_carrier,updated_at,deleted_at",
      ),
      fetchAll<ContatoRow>(
        singuUrl,
        singuKey,
        "contacts",
        "id,company_id,first_name,last_name,full_name,cargo,departamento,email,phone,whatsapp,updated_at,deleted_at",
      ),
      fetchAll<CarrierRow>(
        singuUrl,
        singuKey,
        "carriers",
        "company_id,tipo_transporte,tipo_frete,estados_atendidos,cidades_atendidas,transportadora_validada,tabela_frete",
        false,
      ),
      fetchAll<SupplierRow>(
        singuUrl,
        singuKey,
        "suppliers",
        "company_id,categoria,tipo_fornecedor,produtos,prazo_entrega_medio,tem_integracao",
        false,
      ),
    ]);

    const idsEmpresa = new Set(empresas.map((e) => e.id));
    const agora = new Date().toISOString();

    const empresasUpsert = empresas.map((e) => ({
      id: e.id,
      nome: nomeEmpresa(e),
      razao_social: e.razao_social,
      nome_fantasia: e.nome_fantasia,
      cnpj: e.cnpj,
      website: e.website,
      ramo_atividade: e.ramo_atividade,
      status: e.status,
      is_customer: Boolean(e.is_customer),
      is_supplier: Boolean(e.is_supplier),
      is_carrier: Boolean(e.is_carrier),
      sincronizado_em: agora,
      atualizado_origem: e.updated_at,
    }));

    // Só sincroniza a extensão 1:1 das empresas que vieram na mesma carga;
    // um órfão no Singu faria a FK falhar e derrubaria a transação inteira.
    const carriersUpsert = carriers
      .filter((c) => idsEmpresa.has(c.company_id))
      .map((c) => ({
        empresa_id: c.company_id,
        tipo_transporte: c.tipo_transporte,
        tipo_frete: c.tipo_frete,
        estados_atendidos: c.estados_atendidos,
        cidades_atendidas: c.cidades_atendidas,
        transportadora_validada: c.transportadora_validada,
        tabela_frete: c.tabela_frete,
        sincronizado_em: agora,
      }));

    const fornecedoresUpsert = suppliers
      .filter((s) => idsEmpresa.has(s.company_id))
      .map((s) => ({
        empresa_id: s.company_id,
        categoria: s.categoria,
        tipo_fornecedor: s.tipo_fornecedor,
        produtos: s.produtos,
        prazo_entrega_medio: s.prazo_entrega_medio,
        tem_integracao: s.tem_integracao,
        sincronizado_em: agora,
      }));

    // Contato cuja empresa nao veio na carga nao pode ser gravado: a FK
    // `ext_contatos.empresa_id` recusaria o lote inteiro com 23503 e ninguem
    // sincronizava (a edge respondia 502 desde sempre). Mesmo criterio das
    // extensoes 1:1 acima — so entra o que tem empresa espelhada.
    const contatosUpsert = contatos
      .filter((c) => !c.company_id || idsEmpresa.has(c.company_id))
      .map((c) => ({
        id: c.id,
        empresa_id: c.company_id ?? null,
        nome: nomeContato(c),
        cargo: c.cargo,
        departamento: c.departamento,
        email: c.email,
        telefone: c.phone,
        whatsapp: c.whatsapp,
        sincronizado_em: agora,
        atualizado_origem: c.updated_at,
      }));

    // Ordem importa: as extensões têm FK para ext_empresas.
    const resultado: Record<string, number> = {};
    await gravar(supabase.from("ext_empresas"), "ext_empresas", empresasUpsert, "id", resultado);
    await gravar(supabase.from("ext_transportadoras"), "ext_transportadoras", carriersUpsert, "empresa_id", resultado);
    await gravar(supabase.from("ext_fornecedores"), "ext_fornecedores", fornecedoresUpsert, "empresa_id", resultado);
    await gravar(supabase.from("ext_contatos"), "ext_contatos", contatosUpsert, "id", resultado);

    return json(req, { ok: true, sincronizado_em: agora, linhas: resultado });
  } catch (err) {
    // Nunca devolve detalhe bruto do banco para o cliente.
    console.error("singu-sync falhou:", err);
    return erro(req, "Falha ao sincronizar cadastros do Singu", 502, "SINGU_SYNC_FAILED");
  }
});
