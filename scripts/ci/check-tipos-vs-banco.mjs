#!/usr/bin/env node
// Compara os tipos do front (`src/integrations/supabase/types/*.tables.ts`, escritos a mao) com o
// schema real do banco. Sem isso o codigo compila contra coluna que nao existe e quebra so em
// producao -- foi o que aconteceu com `ext_empresas`, `lalamove_uquotations` e companhia.
//
// Sem `SUPABASE_DB_URL` o check sai VERDE com aviso, mesmo padrao do backup-diario e do contexto.yml:
// um PR de terceiro fork nao tem o segredo e nao pode ficar vermelho por isso.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = fileURLToPath(new URL('../..', import.meta.url));
const DIR_TIPOS = path.join(RAIZ, 'src/integrations/supabase/types');
const BASELINE = path.join(RAIZ, 'scripts/ci/tipos-vs-banco-baseline.json');

// Particao mensal some do banco quando o mes vira; o tipo pode ficar para tras sem quebrar nada.
const PARTICAO = /_y\d{4}m\d{2}$/;

export function parseColunasDoTipo(fonte) {
  const achados = [];
  const reTabela = /^  ([a-z0-9_]+): \{$/gm;
  let m;
  while ((m = reTabela.exec(fonte))) {
    const resto = fonte.slice(m.index + m[0].length);
    const bloco = /^\s+Row: \{\n([\s\S]*?)^\s+\}$/m.exec(resto);
    if (!bloco) continue;
    const colunas = new Set();
    for (const c of bloco[1].matchAll(/^\s+([a-z0-9_]+)\??:/gm)) colunas.add(c[1]);
    achados.push({ relacao: m[1], colunas });
  }
  return achados;
}

export function lerTipos(dir = DIR_TIPOS) {
  const tabelas = new Map();
  const views = new Map();
  let arquivos = [];
  try {
    arquivos = fs.readdirSync(dir).filter((f) => f.endsWith('.tables.ts'));
  } catch {
    return { tabelas, views };
  }
  for (const arquivo of arquivos) {
    const destino = arquivo.startsWith('views.') ? views : tabelas;
    for (const { relacao, colunas } of parseColunasDoTipo(fs.readFileSync(path.join(dir, arquivo), 'utf8'))) {
      destino.set(relacao, { arquivo, colunas });
    }
  }
  return { tabelas, views };
}

export function carregarBaseline(arquivo = BASELINE) {
  try {
    const bruto = JSON.parse(fs.readFileSync(arquivo, 'utf8'));
    const porTipo = new Map();
    for (const [tipo, entradas] of Object.entries(bruto)) {
      if (tipo.startsWith('_')) continue;
      for (const relacao of Object.keys(entradas)) porTipo.set(`${tipo}|${relacao}`, entradas[relacao]);
    }
    return porTipo;
  } catch {
    return new Map();
  }
}

// Separa divergencia aceita de proposito (baseline) da que apareceu agora. Baseline cuja divergencia
// sumiu tambem e reportada: senao a lista cresce e nunca encolhe.
export function aplicarBaseline({ problemas, avisos }, baseline) {
  const vivos = [];
  const aceitos = [];
  const usados = new Set();
  for (const p of problemas) {
    const chave = `${p.tipo}|${p.relacao}`;
    if (baseline.has(chave)) {
      usados.add(chave);
      aceitos.push({ ...p, motivo: baseline.get(chave) });
    } else {
      vivos.push(p);
    }
  }
  const obsoletos = [...baseline.keys()].filter((k) => !usados.has(k));
  return { problemas: vivos, avisos, aceitos, obsoletos };
}

export function comparar(banco, tipos) {
  const problemas = [];
  const avisos = [];
  const nasTipos = new Map([...tipos.tabelas, ...tipos.views]);

  for (const rel of banco) {
    const tipo = nasTipos.get(rel.relacao);
    if (!tipo && PARTICAO.test(rel.relacao)) {
      avisos.push({ tipo: 'particao-sem-tipo', relacao: rel.relacao, detalhe: `particao do banco sem tipo no front (irrelevante: ninguem consulta particao por nome)` });
      continue;
    }
    if (!tipo) {
      problemas.push({
        tipo: 'relacao-sem-tipo',
        relacao: rel.relacao,
        detalhe: `existe no banco (${rel.tipo}) com ${rel.colunas.size} coluna(s) e nao tem tipo no front`,
      });
      continue;
    }
    const faltando = [...rel.colunas].filter((c) => !tipo.colunas.has(c));
    if (faltando.length > 0) {
      problemas.push({
        tipo: 'coluna-sem-tipo',
        relacao: rel.relacao,
        detalhe: `coluna(s) no banco fora do tipo: ${faltando.sort().join(', ')}`,
      });
    }
    const sobrando = [...tipo.colunas].filter((c) => !rel.colunas.has(c));
    if (sobrando.length > 0) {
      problemas.push({
        tipo: 'coluna-fantasma',
        relacao: rel.relacao,
        detalhe: `tipo do front cita coluna(s) que o banco nao tem: ${sobrando.sort().join(', ')}`,
      });
    }
  }

  for (const [relacao, tipo] of nasTipos) {
    if (!banco.some((r) => r.relacao === relacao)) {
      if (PARTICAO.test(relacao)) {
        avisos.push({ tipo: 'particao-historica', relacao, detalhe: `particao ja removida do banco; tipo em ${tipo.arquivo} pode ser apagado` });
      } else {
        problemas.push({
          tipo: 'relacao-fantasma',
          relacao,
          detalhe: `tipado em ${tipo.arquivo} mas nao existe no banco`,
        });
      }
    }
  }
  return { problemas, avisos };
}

const QUERY = `
  select c.relname as relacao,
         case c.relkind when 'r' then 'tabela' when 'p' then 'tabela'
                        when 'v' then 'view' when 'm' then 'view' end as tipo,
         a.attname as coluna
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    join pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
   where n.nspname = 'public'
     and c.relkind in ('r', 'v', 'm', 'p')
   order by c.relname, a.attnum`;

export async function lerBanco(url) {
  const { default: pg } = await import('pg');
  const cliente = new pg.Client({ connectionString: url, ssl: { rejectUnauthorized: false } });
  await cliente.connect();
  try {
    const { rows } = await cliente.query(QUERY);
    const mapa = new Map();
    for (const r of rows) {
      if (!mapa.has(r.relacao)) mapa.set(r.relacao, { relacao: r.relacao, tipo: r.tipo, colunas: new Set() });
      mapa.get(r.relacao).colunas.add(r.coluna);
    }
    return [...mapa.values()];
  } finally {
    await cliente.end();
  }
}

export function relatar({ problemas, avisos, aceitos = [], obsoletos = [] }, log = console) {
  for (const a of avisos) log.log(`aviso: ${a.relacao} — ${a.detalhe}`);
  for (const a of aceitos) log.log(`baseline: ${a.relacao} — ${a.detalhe} (motivo: ${a.motivo})`);
  for (const chave of obsoletos) {
    log.error(`::error::baseline obsoleta em tipos-vs-banco-baseline.json: \`${chave}\` nao corresponde a nenhuma divergencia atual — remova a entrada`);
  }
  if (obsoletos.length > 0) return 1;
  if (problemas.length === 0) {
    log.log('tipos do front batem com o schema do banco');
    return 0;
  }
  log.error(`::error::${problemas.length} divergencia(s) entre os tipos do front e o banco:`);
  for (const p of problemas) log.error(`  - [${p.tipo}] ${p.relacao}: ${p.detalhe}`);
  log.error('Corrija `src/integrations/supabase/types/*.tables.ts` para refletir o schema real.');
  return 1;
}

async function main() {
  const url = process.env.SUPABASE_DB_URL;
  if (!url) {
    console.log('::warning::SUPABASE_DB_URL ausente — comparacao tipos x banco pulada');
    return 0;
  }
  const banco = await lerBanco(url);
  const tipos = lerTipos();
  return relatar(aplicarBaseline(comparar(banco, tipos), carregarBaseline()));
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  main().then((c) => process.exit(c)).catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
