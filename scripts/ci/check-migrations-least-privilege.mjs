#!/usr/bin/env node
// Guard de least privilege nas migrations.
//
// Contexto (13/12/2026): 10 funcoes SECURITY DEFINER estavam executaveis pelo
// cliente `anon` em producao. O `REVOKE ALL ... FROM PUBLIC` que quase toda
// migration escreve NAO remove o grant direto que o default privilegios do
// Supabase entrega a `anon` -- e foi assim que `lgpd_esquecer_telefone` (apaga
// telefone de motorista) ficou chamavel por qualquer pessoa com a chave do bundle.
//
// Regra cobrada: toda funcao SECURITY DEFINER criada por uma migration nova
// precisa, no mesmo arquivo, de um REVOKE que cite a propria funcao e revogue de
// `anon` E de `PUBLIC`. Trigger function fica de fora: o Postgres nao permite
// chama-la fora de um trigger, entao nao ha superficie REST.
//
// Divida historica: `migrations-least-privilege-baseline.json` congela os
// arquivos que ja existiam quando o guard entrou. Arquivo novo (ou fora da
// baseline) e cobrado. Uso: `node scripts/ci/check-migrations-least-privilege.mjs`
// e, para regerar a baseline, `--gerar-baseline`.

import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.resolve(AQUI, '..', '..');
const MIGRATIONS = path.join(RAIZ, 'supabase', 'migrations');
const BASELINE = path.join(AQUI, 'migrations-least-privilege-baseline.json');

const INICIO_FUNCAO = /create\s+(?:or\s+replace\s+)?function\s+(?:public\.)?([a-z0-9_]+)\s*\(/gi;

/** Nomes das funcoes SECURITY DEFINER do arquivo, sem as trigger functions. */
export function funcoesSecurityDefiner(sql) {
  const marcas = [...sql.matchAll(INICIO_FUNCAO)];
  const nomes = new Set();
  for (let i = 0; i < marcas.length; i += 1) {
    const bloco = sql.slice(marcas[i].index, i + 1 < marcas.length ? marcas[i + 1].index : sql.length);
    if (!/security\s+definer/i.test(bloco)) continue;
    if (/returns\s+trigger/i.test(bloco)) continue;
    nomes.add(marcas[i][1].toLowerCase());
  }
  return [...nomes];
}

/** O arquivo revoga execute da funcao de `anon` e de `PUBLIC`? */
export function revogaAnonEPublic(sql, nome) {
  const alvo = new RegExp(`\\b(?:public\\.)?${nome}\\s*\\(`, 'i');
  // DUAS formas validas de revogar uma funcao no Postgres, e o repo usa as duas:
  //   revoke execute on function public.x() from public, anon;   (sem ALL)
  //   revoke all on function public.x() from public, anon;       (com ALL)
  // Exigir a linha comecando por `revoke <nome>(` reprovava a forma com ALL —
  // foi assim que 20261229000000 (get_pending_escalations) ficou vermelho com o
  // REVOKE correto escrito. A linha precisa ser um REVOKE e citar a funcao.
  const linhas = sql
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => /^revoke\b/i.test(l) && alvo.test(l));
  if (linhas.length === 0) return false;
  const texto = linhas.join(' ');
  return /\banon\b/i.test(texto) && /\bpublic\b/i.test(texto);
}

/** Violacoes: [{caminho, funcao}] para arquivos fora da baseline. */
export function auditar(arquivos, baseline = []) {
  const congelados = new Set(baseline.map((b) => path.basename(b)));
  const violacoes = [];
  for (const { caminho, sql } of arquivos) {
    if (congelados.has(path.basename(caminho))) continue;
    for (const funcao of funcoesSecurityDefiner(sql)) {
      if (!revogaAnonEPublic(sql, funcao)) violacoes.push({ caminho, funcao });
    }
  }
  return violacoes;
}

export function lerMigrations(dir = MIGRATIONS) {
  return readdirSync(dir)
    .filter((f) => f.endsWith('.sql'))
    .sort()
    .map((f) => ({ caminho: path.join(dir, f), sql: readFileSync(path.join(dir, f), 'utf8') }));
}

function main(argv) {
  if (argv.includes('--gerar-baseline')) {
    const nomes = lerMigrations().map((m) => path.basename(m.caminho));
    writeFileSync(BASELINE, `${JSON.stringify(nomes, null, 2)}\n`);
    console.log(`baseline gravada com ${nomes.length} migrations`);
    return 0;
  }

  const baseline = JSON.parse(readFileSync(BASELINE, 'utf8'));
  const violacoes = auditar(lerMigrations(), baseline);
  if (violacoes.length === 0) {
    console.log('OK: nenhuma SECURITY DEFINER nova exposta a anon nas migrations');
    return 0;
  }
  console.error('Migration com SECURITY DEFINER sem revoke de anon/PUBLIC:');
  for (const v of violacoes) console.error(`  ${path.basename(v.caminho)}: ${v.funcao}()`);
  console.error('  Revogue de PUBLIC e de anon (o grant direto do Supabase vem do default privilegios).');
  return 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  process.exit(main(process.argv.slice(2)));
}