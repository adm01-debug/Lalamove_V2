#!/usr/bin/env node
// Guard de reversao documentada nas migrations com DDL destrutivo.
//
// Contexto (auditoria de 12/2026): as migrations nao tem arquivo de reversao e
// nada cobrava que o caminho de volta fosse escrito junto do que apaga.
//
// Regra cobrada: migration nova com DROP TABLE, DROP COLUMN, DROP FUNCTION,
// DROP POLICY, ALTER ... TYPE (tipo de coluna; DROP/RENAME/ALTER em tipo),
// DELETE FROM ou TRUNCATE precisa, no proprio arquivo, de UM dos dois blocos:
//
//   -- Reversao:                      (ou "-- Reverter:" / "-- Rollback:")
//   --   CREATE POLICY ... ;          o SQL ou os passos que desfazem
//
//   -- Sem reversao: <por que nao ha como, ou nao precisa, desfazer>
//
// O texto pode vir na linha do cabecalho ou nas linhas "--" coladas a ela (linha
// em branco encerra o bloco) e precisa ter pelo menos 10 letras. O guard confere
// que o bloco existe, nao que o SQL dele funciona.
//
// Nao contam: comentarios e corpo de funcao (`AS $$ ... $$`), que nao executa no
// apply. Bloco `DO $$` e SQL montado em string (`EXECUTE '...'`) contam. DROP
// seguido de CREATE para idempotencia tambem conta: o guard nao distingue de
// substituicao de policy/funcao existente.
//
// Divida historica: `migration-reversao-baseline.json` lista os arquivos que ja
// violavam a regra quando o guard entrou. A lista so encolhe: entrada que nao
// viola mais (ou sumiu) reprova, e `--gerar-baseline` nunca acrescenta nome.
//
// Na CI quem cobra e `check-migration-reversao.unit.mjs`, pelo passo
// `node --test scripts/ci/*.unit.mjs` que o ci.yml ja tem.
// Uso: `node scripts/ci/check-migration-reversao.mjs [--gerar-baseline]`.

import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.resolve(AQUI, '..', '..');
const MIGRATIONS = path.join(RAIZ, 'supabase', 'migrations');
const BASELINE = path.join(AQUI, 'migration-reversao-baseline.json');

// Comentario de linha, de bloco, string, identificador entre aspas, abertura de dollar-quote.
const TRECHOS = /--[^\n]*|\/\*[\s\S]*?\*\/|'(?:[^']|'')*'|"[^"]*"|\$(?:[a-z_]\w*)?\$/gi;

/** Separa o SQL que executa no apply dos comentarios `--` (com o numero da linha). */
export function separar(sql) {
  const comentarios = [];
  let codigo = '';
  let fim = 0;
  const trechos = new RegExp(TRECHOS);
  for (let m = trechos.exec(sql); m; m = trechos.exec(sql)) {
    const trecho = m[0];
    codigo += sql.slice(fim, m.index);
    fim = m.index + trecho.length;
    if (trecho.startsWith('--')) {
      const antes = sql.slice(sql.lastIndexOf('\n', m.index) + 1, m.index);
      if (antes.trim() === '') {
        comentarios.push({ linha: sql.slice(0, m.index).split('\n').length, texto: trecho.slice(2) });
      }
    } else if (trecho.startsWith('/*')) {
      codigo += ' ';
    } else if (trecho.startsWith('$')) {
      const fecha = sql.indexOf(trecho, fim);
      const corpo = sql.slice(fim, fecha === -1 ? sql.length : fecha);
      fim = fecha === -1 ? sql.length : fecha + trecho.length;
      trechos.lastIndex = fim;
      codigo += /\bas\s*$/i.test(codigo) ? ' ' : ` ${separar(corpo).codigo} `;
    } else {
      codigo += trecho;
    }
  }
  return { codigo: codigo + sql.slice(fim), comentarios };
}

const DESTRUTIVOS = [
  ['DROP TABLE', /\bdrop\s+(?:foreign\s+)?table\b/i],
  ['DROP COLUMN', /\bdrop\s+column\b/i],
  // `ALTER TABLE t DROP nome` (sem a palavra COLUMN) tambem apaga a coluna.
  [
    'DROP COLUMN',
    /\balter\s+table\b[^;]*?\bdrop\s+(?!column\b|constraint\b|not\s+null\b|default\b|identity\b|expression\b)(?:if\s+exists\s+)?["a-z_]/i,
  ],
  ['DROP FUNCTION', /\bdrop\s+function\b/i],
  ['DROP POLICY', /\bdrop\s+policy\b/i],
  ['ALTER ... TYPE', /\balter\s+(?:column\s+)?(?:"[^"]+"|\w+)\s+(?:set\s+data\s+)?type\b/i],
  ['ALTER ... TYPE', /\balter\s+type\s+[\w".]+\s+(?:drop|alter|rename)\b/i],
  ['DELETE', /\bdelete\s+from\b/i],
  // So no inicio de comando: `REVOKE ... TRUNCATE ON` e `BEFORE TRUNCATE` nao apagam nada.
  ['TRUNCATE', /(?:^|;|'|\bbegin\b|\bthen\b|\belse\b|\bloop\b)\s*truncate\b/i],
];

/** Tipos de comando destrutivo que o arquivo executa. */
export function comandosDestrutivos(sql) {
  const { codigo } = separar(sql);
  return [...new Set(DESTRUTIVOS.filter(([, re]) => re.test(codigo)).map(([nome]) => nome))];
}

const CABECALHO = /^\s*(?:sem\s+revers[aã]o|revers[aã]o|reverter|rollback)(?:\s*\([^)]*\))?\s*:(.*)$/i;
const MINIMO_DE_LETRAS = 10;

/** O arquivo tem bloco de reversao ou justificativa com texto de verdade? */
export function temReversao(sql) {
  const { comentarios } = separar(sql);
  return comentarios.some((c, i) => {
    const m = CABECALHO.exec(c.texto);
    if (!m) return false;
    let texto = m[1];
    for (let j = i + 1; j < comentarios.length && comentarios[j].linha === c.linha + (j - i); j += 1) {
      texto += comentarios[j].texto;
    }
    return (texto.match(/\p{L}/gu) ?? []).length >= MINIMO_DE_LETRAS;
  });
}

/** Arquivos que executam comando destrutivo sem documentar a volta. */
export function semReversao(migrations) {
  return migrations
    .map(({ nome, sql }) => ({ nome, comandos: comandosDestrutivos(sql), sql }))
    .filter((m) => m.comandos.length > 0 && !temReversao(m.sql))
    .map(({ nome, comandos }) => ({ nome, comandos }));
}

/** Violacoes novas e entradas da baseline que ja nao se aplicam. */
export function auditar(migrations, baseline) {
  const violando = semReversao(migrations);
  const congelados = new Set(baseline);
  const nomes = new Set(violando.map((v) => v.nome));
  return {
    violacoes: violando.filter((v) => !congelados.has(v.nome)),
    sobras: baseline.filter((nome) => !nomes.has(nome)),
  };
}

export function lerMigrations(dir = MIGRATIONS) {
  return readdirSync(dir)
    .filter((f) => f.endsWith('.sql'))
    .sort()
    .map((nome) => ({ nome, sql: readFileSync(path.join(dir, nome), 'utf8') }));
}

export function lerBaseline(arquivo = BASELINE) {
  return JSON.parse(readFileSync(arquivo, 'utf8'));
}

function main(argv) {
  const migrations = lerMigrations();

  if (argv.includes('--gerar-baseline')) {
    const atuais = semReversao(migrations).map((v) => v.nome);
    const anterior = existsSync(BASELINE) ? new Set(lerBaseline()) : null;
    const nomes = anterior ? atuais.filter((n) => anterior.has(n)) : atuais;
    writeFileSync(BASELINE, `${JSON.stringify(nomes, null, 2)}\n`);
    console.log(`baseline gravada com ${nomes.length} migrations`);
    return 0;
  }

  const { violacoes, sobras } = auditar(migrations, lerBaseline());
  if (violacoes.length === 0 && sobras.length === 0) {
    console.log('OK: nenhuma migration nova destrutiva sem reversao documentada');
    return 0;
  }
  if (violacoes.length > 0) {
    console.error('Migration destrutiva sem reversao documentada:');
    for (const v of violacoes) console.error(`  ${v.nome}: ${v.comandos.join(', ')}`);
    console.error('  Escreva no arquivo "-- Reversao:" seguido do SQL que desfaz,');
    console.error('  ou "-- Sem reversao: <motivo>".');
  }
  if (sobras.length > 0) {
    console.error('Entrada da baseline que nao viola mais (rode com --gerar-baseline):');
    for (const nome of sobras) console.error(`  ${nome}`);
  }
  return 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  process.exit(main(process.argv.slice(2)));
}
