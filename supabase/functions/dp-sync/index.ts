import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.89.0";
import { requireRole } from "../_shared/auth.ts";
import { corsFor } from "../_shared/cors.ts";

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
 *   DP_SUPABASE_SERVICE_ROLE_KEY   chave secreta do projeto DP
 * Sem elas, a acao responde 503 explicito em vez de sincronizar vazio.
 */

const PAGE = 1000;

interface ColaboradorRow {
  id: string;
  nome: string;
  nome_social: string | null;
  email: string | null;
  telefone: string | null;
  celular: string | null;
  data_admissao: string | null;
  data_demissao: string | null;
  status: string | null;
  foto_url: string | null;
  updated_at: string | null;
  cargos: { nome: string | null; cbo: string | null } | null;
  departamentos: { nome: string | null } | null;
}

interface CargoRow {
  id: string;
  nome: string;
  cbo: string | null;
  nivel: string | null;
  ativo: boolean | null;
}

interface DepartamentoRow {
  id: string;
  nome: string;
  codigo: string | null;
  ativo: boolean | null;
}

function json(req: Request, body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsFor(req), "Content-Type": "application/json" },
  });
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
    const res = await fetch(url, {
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
  if (req.method === "OPTIONS") return new Response(null, { headers: corsFor(req) });

  const authCheck = await requireRole(req, ["admin", "manager"]);
  if (authCheck.error) return authCheck.error;

  const dpUrl = (Deno.env.get("DP_SUPABASE_URL") ?? "").replace(/\/$/, "");
  const dpKey = Deno.env.get("DP_SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (!dpUrl || !dpKey) {
    return json(
      req,
      { error: "Sincronizacao do Departamento Pessoal nao configurada", code: "DP_NOT_CONFIGURED" },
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
        "id,nome,nome_social,email,telefone,celular,data_admissao,data_demissao,status,foto_url,updated_at,cargos(nome,cbo),departamentos(nome)",
        "id.asc",
      ),
      fetchAll<CargoRow>(dpUrl, dpKey, "cargos", "id,nome,cbo,nivel,ativo", "id.asc"),
      fetchAll<DepartamentoRow>(dpUrl, dpKey, "departamentos", "id,nome,codigo,ativo", "id.asc"),
    ]);

    const agora = new Date().toISOString();

    const colaboradoresUpsert = colaboradores.map((c) => ({
      id: c.id,
      nome: c.nome,
      nome_social: c.nome_social,
      email: c.email,
      telefone: c.telefone,
      celular: c.celular,
      cargo: c.cargos?.nome ?? null,
      departamento: c.departamentos?.nome ?? null,
      cbo: c.cargos?.cbo ?? null,
      data_admissao: c.data_admissao,
      data_demissao: c.data_demissao,
      status: c.status,
      foto_url: c.foto_url,
      sincronizado_em: agora,
      atualizado_origem: c.updated_at,
    }));

    const cargosUpsert = cargos.map((c) => ({
      id: c.id,
      nome: c.nome,
      cbo: c.cbo,
      nivel: c.nivel,
      ativo: c.ativo ?? true,
      sincronizado_em: agora,
    }));

    const departamentosUpsert = departamentos.map((d) => ({
      id: d.id,
      nome: d.nome,
      codigo: d.codigo,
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
    return json(req, { error: "Falha ao sincronizar colaboradores", code: "DP_SYNC_FAILED" }, 502);
  }
});
