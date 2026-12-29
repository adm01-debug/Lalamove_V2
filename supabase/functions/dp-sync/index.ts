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
 * Espelha os colaboradores da Promo Brindes do Departamento_Pessoal_V3 nas
 * tabelas `ext_colaboradores`, `ext_cargos` e `ext_departamentos`.
 *
 * O DP e a fonte unica. Este endpoint nunca grava la, so le e copia — o
 * Lalamove nunca cria pessoa pela aplicacao (RLS so libera SELECT).
 *
 * Dados pessoais sensiveis (cpf, salario, banco, endereco) ficam fora do
 * SELECT de proposito: o espelho so precisa de identidade profissional.
 *
 * Variaveis esperadas no projeto Lalamove:
 *   DP_SUPABASE_URL                https://frjbfeamybqsejlvmqbl.supabase.co
 *   DP_SUPABASE_SECRET_KEY         chave secreta do projeto DP
 * Aceita tambem o nome legado DP_SUPABASE_SERVICE_ROLE_KEY.
 * Sem elas, a acao responde 503 explicito em vez de sincronizar vazio.
 */

const PAGE = 1000;

/**
 * Colunas conforme o schema real de producao do DP. `cargo`/`departamento`/
 * `cbo` sao texto denormalizado na propria tabela — nao ha embed PostgREST
 * para `cargos`/`departamentos`, que sao apenas os catalogos.
 */
interface ColaboradorRow {
  id: string;
  nome_completo: string;
  nome_social: string | null;
  email: string | null;
  telefone: string | null;
  celular: string | null;
  cargo: string | null;
  departamento: string | null;
  cbo: string | null;
  data_admissao: string | null;
  data_desligamento: string | null;
  status: string | null;
  foto_url: string | null;
  updated_at: string | null;
}

interface CargoRow {
  id: string;
  nome: string;
  cbo: string | null;
  nivel_hierarquico: string | null;
  ativo: boolean | null;
}

interface DepartamentoRow {
  id: string;
  nome: string;
  codigo_centro_custo: string | null;
  ativo: boolean | null;
}

function json(req: Request, body: unknown, status = 200) {
  // Etapa 35: o 200 também leva `x-contract-version` (e os headers de
  // deprecação em v1). Antes só o corpo de erro carregava a versão.
  return jsonResponse(body, status, corsFor(req), resolveContractVersion(req));
}

/**
 * Toda falha sai no envelope unico do contrato (code/message/fields), igual ao
 * 422 da validacao: antes cada status daqui saia como `{ error, code }`. O
 * codigo de dominio (`DP_SYNC_FAILED`, `DP_NOT_CONFIGURED`) nao existe em
 * ERROR_CODES, entao viaja no inicio da `message` para nao se perder.
 */
function erro(req: Request, codigoDominio: string, message: string, status: number): Response {
  return json(
    req,
    buildErrorBody(
      errorCodeForStatus(status),
      `${codigoDominio}: ${message}`,
      [],
      resolveContractVersion(req),
    ),
    status,
  );
}

async function fetchAll<T>(
  baseUrl: string,
  key: string,
  table: string,
  select: string,
  order: string,
): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const url = `${baseUrl}/rest/v1/${table}?select=${encodeURIComponent(select)}` +
      `&order=${order}&limit=${PAGE}&offset=${from}`;
    // Etapa 183/B-EDGE-27: leitura paginada no banco de origem sem prazo
    // prendia a sincronizacao inteira se o PostgREST nao respondesse.
    const res = await fetchComPrazo(url, {
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        "Accept-Profile": "public",
      },
    });
    if (!res.ok) {
      throw new Error(`${table}: ${res.status} ${await res.text()}`);
    }
    const page = (await res.json()) as T[];
    out.push(...page);
    if (page.length < PAGE) return out;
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
  const { error } = await tabela.upsert(rows as never, { onConflict: chave });
  if (error) throw new Error(`${nome}: ${error.message}`);
  resultado[nome] = rows.length;
}

serve(async (req) => {
  const contractRes = contractSchemaResponse(req, "dp-sync");
  if (contractRes) return contractRes;
  if (req.method === "OPTIONS") return new Response(null, { headers: corsFor(req) });

  const authCheck = await requireRole(req, ["admin", "manager"]);
  if (authCheck.error) return authCheck.error;

  // Contrato de entrada DEPOIS do gate de papel: quem nao tem papel recebe
  // 401/403 e nao descobre o formato do payload (mesma ordem de `geo-admin`).
  const contractVersion = resolveContractVersion(req);
  trackContractUsage("dp-sync", contractVersion);
  const parsedBody = await parseJsonBody(req, contractVersion);
  if (!parsedBody.ok) return errorResponse(parsedBody, corsFor(req));
  const contract = validateContract(
    getSchema("dp-sync", contractVersion),
    parsedBody.value,
    contractVersion,
  );
  if (!contract.ok) return errorResponse(contract, corsFor(req));

  const dpUrl = (Deno.env.get("DP_SUPABASE_URL") ?? "").replace(/\/$/, "");
  const dpKey = Deno.env.get("DP_SUPABASE_SECRET_KEY") ??
    Deno.env.get("DP_SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (!dpUrl || !dpKey) {
    return erro(
      req,
      "DP_NOT_CONFIGURED",
      "Sincronizacao do Departamento Pessoal nao configurada",
      503,
    );
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  try {
    const [colaboradores, cargos, departamentos] = await Promise.all([
      fetchAll<ColaboradorRow>(
        dpUrl,
        dpKey,
        "colaboradores",
        "id,nome_completo,nome_social,email,telefone,celular,cargo,departamento,cbo,data_admissao,data_desligamento,status,foto_url,updated_at",
        "id.asc",
      ),
      fetchAll<CargoRow>(dpUrl, dpKey, "cargos", "id,nome,cbo,nivel_hierarquico,ativo", "id.asc"),
      fetchAll<DepartamentoRow>(dpUrl, dpKey, "departamentos", "id,nome,codigo_centro_custo,ativo", "id.asc"),
    ]);

    const agora = new Date().toISOString();

    const colaboradoresUpsert = colaboradores.map((c) => ({
      id: c.id,
      nome: c.nome_completo,
      nome_social: c.nome_social,
      email: c.email,
      telefone: c.telefone,
      celular: c.celular,
      cargo: c.cargo,
      departamento: c.departamento,
      cbo: c.cbo,
      data_admissao: c.data_admissao,
      data_demissao: c.data_desligamento,
      status: c.status,
      foto_url: c.foto_url,
      sincronizado_em: agora,
      atualizado_origem: c.updated_at,
    }));

    const cargosUpsert = cargos.map((c) => ({
      id: c.id,
      nome: c.nome,
      cbo: c.cbo,
      nivel: c.nivel_hierarquico,
      ativo: c.ativo ?? true,
      sincronizado_em: agora,
    }));

    const departamentosUpsert = departamentos.map((d) => ({
      id: d.id,
      nome: d.nome,
      codigo: d.codigo_centro_custo,
      ativo: d.ativo ?? true,
      sincronizado_em: agora,
    }));

    const resultado: Record<string, number> = {};
    await gravar(supabase.from("ext_cargos"), "ext_cargos", cargosUpsert, "id", resultado);
    await gravar(supabase.from("ext_departamentos"), "ext_departamentos", departamentosUpsert, "id", resultado);
    await gravar(supabase.from("ext_colaboradores"), "ext_colaboradores", colaboradoresUpsert, "id", resultado);

    return json(req, { ok: true, sincronizado_em: agora, linhas: resultado });
  } catch (err) {
    // Nunca devolve detalhe bruto do banco para o cliente.
    console.error("dp-sync falhou:", err);
    return erro(req, "DP_SYNC_FAILED", "Falha ao sincronizar colaboradores", 502);
  }
});
