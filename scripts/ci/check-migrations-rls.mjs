#!/usr/bin/env node
// Guard de RLS nas migrations.
//
// Regra cobrada, por arquivo:
//   1. toda tabela criada (exceto TEMP) recebe ENABLE ROW LEVEL SECURITY no mesmo
//      arquivo -- sem isso a chave publica do bundle le e escreve a tabela. Vale
//      tambem para particao, que nao herda o RLS no acesso direto;
//   2. nenhuma policy com USING (true) / WITH CHECK (true), a nao ser com
//      `TO service_role`. Sem clausula TO, a policy vale para PUBLIC.
//
// Divida historica: `migrations-rls-baseline.json` congela cada violacao (arquivo
// + objeto) que ja existia quando o guard entrou. Uso:
// `node scripts/ci/check-migrations-rls.mjs` e `--gerar-baseline`.
//
// Limite conhecido: e leitura de texto. Expressao montada em tempo de execucao
// (`USING (%s)`) e DISABLE ROW LEVEL SECURITY nao sao cobrados.

import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.resolve(AQUI, '..', '..');
const MIGRATIONS = path.join(RAIZ, 'supabase', 'migrations');
const BASELINE = path.join(AQUI, 'migrations-rls-baseline.json');

const PARTE = String.raw`(?:"[^"]+"|[a-z_][a-z0-9_$]*|%(?:\d+\$)?[sIL])`;
const NOME = String.raw`(?:${PARTE}(?:\.${PARTE})?|'\s*\|\|)`;

const CRIA_TABELA = new RegExp(
  String.raw`\bcreate\s+(?:(?:global|local)\s+)?(temp\s+|temporary\s+|unlogged\s+)?table\s+(?:if\s+not\s+exists\s+)?(${NOME})`,
  'gi',
);
const LIGA_RLS = new RegExp(
  String.raw`\balter\s+table\s+(?:if\s+exists\s+)?(?:only\s+)?(${NOME})[^;]*?\benable\s+row\s+level\s+security`,
  'gi',
);
const POLICY = new RegExp(String.raw`\b(?:create|alter)\s+policy\s+("[^"]+"|[^\s"]+)\s+on\s+(${NOME})`, 'gi');

/** Remove comentarios sem confundir `--` dentro de string ou identificador. */
export function semComentarios(sql) {
  return sql.replace(/('[^']*'|"[^"]*")|--[^\n]*|\/\*[\s\S]*?\*\//g, (_, literal) => literal ?? ' ');
}

/** `public.x`, `"x"` e `X` sao a mesma tabela; nome montado em execucao vira um so. */
function normalizar(nome) {
  if (/[%']/.test(nome)) return '<dinamica>';
  return nome
    .split('.')
    .map((p) => (p.startsWith('"') ? p.slice(1, -1) : p.toLowerCase()))
    .join('.')
    .replace(/^public\./, '');
}

/** Do ponto dado ate o `;` que fecha o statement, fora de parenteses. */
function restoDoStatement(sql, inicio) {
  let nivel = 0;
  let i = inicio;
  for (; i < sql.length; i += 1) {
    if (sql[i] === '(') nivel += 1;
    else if (sql[i] === ')') nivel -= 1;
    if (nivel < 0 || (nivel === 0 && sql[i] === ';')) break;
  }
  return sql.slice(inicio, i);
}

/** `USING` e/ou `WITH CHECK` cuja expressao inteira e `true`. */
function clausulasAbertas(statement) {
  const abertas = [];
  for (const m of statement.matchAll(/\b(using|with\s+check)\s*\(/gi)) {
    let nivel = 1;
    let i = m.index + m[0].length;
    const inicio = i;
    for (; i < statement.length && nivel > 0; i += 1) {
      if (statement[i] === '(') nivel += 1;
      else if (statement[i] === ')') nivel -= 1;
    }
    const expressao = statement.slice(inicio, i - 1).replace(/[\s()]/g, '');
    if (/^true(::bool(ean)?)?$/i.test(expressao)) abertas.push(m[1].replace(/\s+/g, ' ').toUpperCase());
  }
  return abertas;
}

function soServiceRole(statement) {
  const papel = String.raw`"?[a-z0-9_%$]+"?`;
  const antesDaExpressao = statement.split(/\b(?:using|with\s+check)\s*\(/i)[0];
  const to = new RegExp(String.raw`\bto\s+(${papel}(?:\s*,\s*${papel})*)`, 'i').exec(antesDaExpressao);
  if (!to) return false;
  return to[1].split(',').every((p) => p.trim().replace(/"/g, '').toLowerCase() === 'service_role');
}

/** Violacoes de um arquivo, como texto estavel (e a chave da baseline). */
export function violacoesDoSql(sql) {
  const limpo = semComentarios(sql);
  const violacoes = new Set();

  const comRls = new Set([...limpo.matchAll(LIGA_RLS)].map((m) => normalizar(m[1])));
  for (const [, tipo, nome] of limpo.matchAll(CRIA_TABELA)) {
    if (/^temp/i.test(tipo ?? '')) continue;
    const tabela = normalizar(nome);
    if (!comRls.has(tabela)) violacoes.add(`tabela ${tabela} sem ENABLE ROW LEVEL SECURITY`);
  }

  for (const m of limpo.matchAll(POLICY)) {
    const statement = restoDoStatement(limpo, m.index + m[0].length);
    if (soServiceRole(statement)) continue;
    for (const clausula of clausulasAbertas(statement)) {
      violacoes.add(`policy ${m[1].replace(/"/g, '')} em ${normalizar(m[2])} com ${clausula} (true)`);
    }
  }

  return [...violacoes];
}

/** Violacoes `arquivo: descricao` que nao estao na baseline. */
export function auditar(arquivos, baseline = []) {
  const congeladas = new Set(baseline);
  return arquivos
    .flatMap(({ caminho, sql }) => violacoesDoSql(sql).map((v) => `${path.basename(caminho)}: ${v}`))
    .filter((v) => !congeladas.has(v));
}

export function lerMigrations(dir = MIGRATIONS) {
  return readdirSync(dir)
    .filter((f) => f.endsWith('.sql'))
    .sort()
    .map((f) => ({ caminho: path.join(dir, f), sql: readFileSync(path.join(dir, f), 'utf8') }));
}

export function lerBaseline(arquivo = BASELINE) {
  return JSON.parse(readFileSync(arquivo, 'utf8'));
}

function main(argv) {
  if (argv.includes('--gerar-baseline')) {
    const violacoes = auditar(lerMigrations());
    writeFileSync(BASELINE, `${JSON.stringify(violacoes, null, 2)}\n`);
    console.log(`baseline gravada com ${violacoes.length} violacoes`);
    return 0;
  }

  const violacoes = auditar(lerMigrations(), lerBaseline());
  if (violacoes.length === 0) {
    console.log('OK: nenhuma migration nova sem RLS ou com policy aberta');
    return 0;
  }
  console.error('Migration que abre tabela para a chave publica:');
  for (const v of violacoes) console.error(`  ${v}`);
  console.error('  Ligue o RLS no mesmo arquivo; policy com (true) so com TO service_role.');
  return 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  process.exit(main(process.argv.slice(2)));
}
