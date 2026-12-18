#!/usr/bin/env node
// Guard de data futura no nome das migrations.
//
// Contexto (item 794): em 18/12/2026 o repo tem 25 migrations carimbadas com
// 2027, algumas em janeiro de 2027. O timestamp do nome e o que define a ORDEM
// de aplicacao; carimbo no futuro faz uma migration criada hoje nascer "antes"
// das futuras ja existentes, o deploy pode aplicar fora de ordem e a proxima
// migration real precisa de um numero ainda maior para nao ficar atras.
//
// Regra cobrada: migration NOVA nao pode carimbar data posterior a hoje. Uma
// pequena folga cobre fuso (o runner roda em UTC e o commit pode ser feito no
// fim do dia em UTC-3): aceita ate HOJE + 1 dia.
//
// Divida historica: `migration-data-futura-baseline.json` congela os arquivos
// que ja existiam quando o guard entrou. Arquivo novo (ou fora da baseline) e
// cobrado. Uso: `node scripts/ci/check-migration-data-futura.mjs` e, para
// regerar a baseline, `--gerar-baseline`.

import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.resolve(AQUI, '..', '..');
const MIGRATIONS = path.join(RAIZ, 'supabase', 'migrations');
const BASELINE = path.join(AQUI, 'migration-data-futura-baseline.json');

/** Folga em dias para nao quebrar quem commita no fim do dia em UTC-3. */
const FOLGA_DIAS = 1;

const NOME = /^(\d{14})_[a-z0-9_]+\.sql$/i;

/** Devolve a data (YYYY-MM-DD) carimbada no nome, ou null se o nome nao segue o padrao. */
export function dataDoNome(arquivo) {
  const m = NOME.exec(arquivo);
  if (!m) return null;
  const t = m[1];
  return `${t.slice(0, 4)}-${t.slice(4, 6)}-${t.slice(6, 8)}`;
}

/** Compara duas datas YYYY-MM-DD sem depender do fuso da maquina. */
export function limiteAceito(hojeIso, folga = FOLGA_DIAS) {
  const [a, m, d] = hojeIso.split('-').map(Number);
  const limite = new Date(Date.UTC(a, m - 1, d));
  limite.setUTCDate(limite.getUTCDate() + folga);
  return limite.toISOString().slice(0, 10);
}

/** Migrations fora da baseline carimbadas depois do limite. */
export function auditar(arquivos, hojeIso, baseline) {
  const congelados = new Set(baseline);
  const limite = limiteAceito(hojeIso);
  const violacoes = [];
  for (const nome of arquivos) {
    if (congelados.has(nome)) continue;
    const data = dataDoNome(nome);
    if (data === null) {
      violacoes.push({ nome, motivo: 'nome fora do padrao AAAAAMMDDHHMMSS_slug.sql' });
      continue;
    }
    if (data > limite) violacoes.push({ nome, motivo: `carimbada ${data}, limite ${limite}` });
  }
  return violacoes;
}

export function lerMigrations(dir = MIGRATIONS) {
  return readdirSync(dir)
    .filter((f) => f.endsWith('.sql'))
    .sort();
}

function main(argv) {
  const arquivos = lerMigrations();

  if (argv.includes('--gerar-baseline')) {
    writeFileSync(BASELINE, `${JSON.stringify(arquivos, null, 2)}\n`);
    console.log(`baseline gravada com ${arquivos.length} migrations`);
    return 0;
  }

  const baseline = JSON.parse(readFileSync(BASELINE, 'utf8'));
  const hoje = new Date().toISOString().slice(0, 10);
  const violacoes = auditar(arquivos, hoje, baseline);

  if (violacoes.length === 0) {
    console.log('OK: nenhuma migration nova carimbada no futuro');
    return 0;
  }

  console.error('Migration com data futura no nome (a ordem de aplicacao e o timestamp):');
  for (const v of violacoes) console.error(`  ${v.nome}: ${v.motivo}`);
  console.error('  Carimbe a data do dia. O timestamp define a ordem em que o deploy aplica.');
  return 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  process.exit(main(process.argv.slice(2)));
}
