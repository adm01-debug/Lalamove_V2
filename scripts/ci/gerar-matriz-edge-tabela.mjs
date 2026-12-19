#!/usr/bin/env node
/**
 * Matriz edge function x tabela. Portado do Zapp Web V2.
 *
 * Escaneia `supabase/functions/<funcao>/**\/*.ts` (sem testes, sem `_shared`) e anota cada
 * tabela citada em `.from('tabela')`, cada RPC chamada em `.rpc('funcao')` e cada `.from(expr)`
 * com nome em variável (que não dá para resolver estaticamente). Serve para responder, sem abrir
 * 27 pastas, "quem escreve nesta tabela?" e "quem depende desta RPC?" — perguntas que aparecem
 * em toda migration e em todo incidente de RLS.
 *
 * Item 711 (CI-5): `.rpc()` e `.from(variável)` deixaram de ficar escondidos; SQL cru é acusado
 * na coluna própria (nenhuma edge usa hoje).
 *
 * Adaptação ao Lalamove V2: a saída vai para `docs/ci/MATRIZ_EDGE_TABELA.md`
 * (no Zapp era `docs/migration/`, pasta que não existe aqui).
 *
 * Uso:
 *   node scripts/ci/gerar-matriz-edge-tabela.mjs           # gera o markdown
 *   node scripts/ci/gerar-matriz-edge-tabela.mjs --check    # falha se desatualizado
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const SAIDA = 'docs/ci/MATRIZ_EDGE_TABELA.md';
// `(?<!storage)` evita casar `sb.storage.from('bucket')`: bucket de storage não é tabela.
const PADRAO_FROM = /(?<!storage)\.from\(\s*(['"`])([A-Za-z_][\w.]*)\1/g;
// `.from(expr)` sem literal: a tabela vem de payload/config e não dá para resolver só pelo texto.
const PADRAO_FROM_VARIAVEL = /(?<!storage)\.from\(\s*([A-Za-z_$][\w$.[\]'"]*)\s*\)/g;
// `.rpc('nome')` literal. `.rpc(fn, args)` (nome em variável) não é resolvido estaticamente.
const PADRAO_RPC = /\.rpc\(\s*(['"`])([A-Za-z_][\w.]*)\1/g;
// SQL cru: template `sql\`...\`` ou chamada `.sql()/.unsafe()` com verbo SQL.
const PADRAO_SQL_CRU = /(?:\bsql\s*`|\.(?:sql|unsafe)\(\s*['"`])\s*[\s\S]*?\b(?:SELECT|INSERT|UPDATE|DELETE)\b[^`'"]*(?:`|['"])/g;

export function extrairTabelas(fonte) {
  const tabelas = new Set();
  for (const m of fonte.matchAll(PADRAO_FROM)) tabelas.add(m[2]);
  return tabelas;
}

export function extrairRpcs(fonte) {
  const rpcs = new Set();
  for (const m of fonte.matchAll(PADRAO_RPC)) rpcs.add(m[2]);
  return rpcs;
}

export function extrairFromVariavel(fonte) {
  const exprs = new Set();
  for (const m of fonte.matchAll(PADRAO_FROM_VARIAVEL)) exprs.add(m[1]);
  return exprs;
}

export function extrairSqlCru(fonte) {
  return [...fonte.matchAll(PADRAO_SQL_CRU)].map((m) => m[0].replace(/\s+/g, ' ').trim());
}

function listarTs(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return listarTs(p);
    return e.name.endsWith('.ts') && !/\.(test|spec)\.ts$/.test(e.name) ? [p] : [];
  });
}

function listarFuncoes(dirFuncoes) {
  return readdirSync(dirFuncoes, { withFileTypes: true })
    .filter((e) => e.isDirectory() && !e.name.startsWith('_'))
    .map((e) => e.name)
    .sort();
}

export function montarMatriz(dirFuncoes) {
  const matriz = new Map();
  for (const f of listarFuncoes(dirFuncoes)) {
    const tabelas = new Set();
    for (const arq of listarTs(path.join(dirFuncoes, f))) {
      for (const t of extrairTabelas(readFileSync(arq, 'utf8'))) tabelas.add(t);
    }
    matriz.set(f, [...tabelas].sort());
  }
  return matriz;
}

/**
 * O que a matriz de tabelas não enxerga: RPCs literais, `.from(expressao)` e SQL cru.
 * Mesmas funções e mesmos arquivos de `montarMatriz` (sem testes e sem `_shared`).
 */
export function montarExtras(dirFuncoes) {
  const extras = new Map();
  for (const f of listarFuncoes(dirFuncoes)) {
    const rpcs = new Set();
    const fromVariavel = new Set();
    const sqlCru = new Set();
    for (const arq of listarTs(path.join(dirFuncoes, f))) {
      const fonte = readFileSync(arq, 'utf8');
      for (const r of extrairRpcs(fonte)) rpcs.add(r);
      for (const v of extrairFromVariavel(fonte)) fromVariavel.add(v);
      for (const s of extrairSqlCru(fonte)) sqlCru.add(`${path.basename(arq)}: ${s}`);
    }
    extras.set(f, {
      rpcs: [...rpcs].sort(),
      fromVariavel: [...fromVariavel].sort(),
      sqlCru: [...sqlCru].sort(),
    });
  }
  return extras;
}

function lista(itens) {
  return itens.length ? itens.map((t) => `\`${t}\``).join(', ') : '—';
}

export function renderizar(matriz, extras = new Map()) {
  const porTabela = new Map();
  for (const [f, ts] of matriz) for (const t of ts) porTabela.set(t, [...(porTabela.get(t) ?? []), f]);
  const porRpc = new Map();
  for (const [f, ex] of extras) for (const r of ex.rpcs) porRpc.set(r, [...(porRpc.get(r) ?? []), f]);
  const linhas = [
    '# Matriz edge function x tabela',
    '',
    '> Gerado por `node scripts/ci/gerar-matriz-edge-tabela.mjs` — não editar à mão.',
    "> Fonte: chamadas `.from('tabela')`, `.rpc('funcao')` e `.from(expressao)` em `supabase/functions/<funcao>/**/*.ts` (sem testes e sem `_shared`).",
    '>',
    "> Chamadas `storage.from('bucket')` são bucket de storage, não tabela, e ficam de fora.",
    '> `.rpc(nome, args)` com o nome em variável (passkey-login/register) não é resolvido estaticamente.',
    '> `.from(expressao)` não é resolvido estaticamente e aparece listado em "From em variável".',
    '> SQL cru é acusado em "SQL cru" (`sql` + template ou `.sql()/.unsafe()`); hoje nenhuma edge usa.',
    '',
    '## Por função',
    '',
    '| Função | Tabelas | RPCs | From em variável | SQL cru |',
    '|---|---|---|---|---|',
  ];
  for (const [f, ts] of matriz) {
    const ex = extras.get(f) ?? { rpcs: [], fromVariavel: [], sqlCru: [] };
    linhas.push(`| \`${f}\` | ${lista(ts)} | ${lista(ex.rpcs)} | ${lista(ex.fromVariavel)} | ${lista(ex.sqlCru)} |`);
  }
  linhas.push('', '## Por tabela', '', '| Tabela | Funções |', '|---|---|');
  for (const t of [...porTabela.keys()].sort()) {
    linhas.push(`| \`${t}\` | ${porTabela.get(t).map((f) => `\`${f}\``).join(', ')} |`);
  }
  if (extras.size) {
    linhas.push('', '## Por RPC', '', '| RPC | Funções |', '|---|---|');
    for (const r of [...porRpc.keys()].sort()) {
      linhas.push(`| \`${r}\` | ${porRpc.get(r).map((f) => `\`${f}\``).join(', ')} |`);
    }
    const comVariavel = [...extras].filter(([, ex]) => ex.fromVariavel.length);
    if (comVariavel.length) {
      linhas.push('', '## From em variável (não resolvido)', '', '| Função | Expressão |', '|---|---|');
      for (const [f, ex] of comVariavel) for (const v of ex.fromVariavel) linhas.push(`| \`${f}\` | \`${v}\` |`);
    }
    const comSqlCru = [...extras].filter(([, ex]) => ex.sqlCru.length);
    linhas.push('', '## SQL cru', '');
    if (comSqlCru.length) {
      linhas.push('| Função | Ocorrência |', '|---|---|');
      for (const [f, ex] of comSqlCru) for (const s of ex.sqlCru) linhas.push(`| \`${f}\` | ${s.replace(/\|/g, '\\|')} |`);
    } else {
      linhas.push('Nenhuma edge usa SQL cru.');
    }
  }
  return `${linhas.join('\n')}\n`;
}

export function main(argv = process.argv.slice(2)) {
  const dirFuncoes = path.join(RAIZ, 'supabase/functions');
  const md = renderizar(montarMatriz(dirFuncoes), montarExtras(dirFuncoes));
  const destino = path.join(RAIZ, SAIDA);
  if (argv.includes('--check')) {
    if (!existsSync(destino) || readFileSync(destino, 'utf8') !== md) {
      console.error(`${SAIDA} desatualizado: rode node scripts/ci/gerar-matriz-edge-tabela.mjs`);
      return 1;
    }
    console.log(`OK: ${SAIDA} bate com supabase/functions/.`);
    return 0;
  }
  mkdirSync(path.dirname(destino), { recursive: true });
  writeFileSync(destino, md);
  console.log(`${SAIDA} gerado`);
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main();
}
