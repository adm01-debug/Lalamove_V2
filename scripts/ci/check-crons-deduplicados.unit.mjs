// Guarda da etapa 259: as rotinas de limpeza nao podem voltar a ter dois jobs.
// A migration de 09/01/2026 e a de 12/07/2026 agendavam, cada uma com seu nome,
// exatamente as mesmas duas funcoes. A de 04/12/2026 removeu os nomes antigos.
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const MIG = join(REPO, 'supabase', 'migrations');
const REMOVIDOS = ['daily-cleanup-tokens-and-attempts', 'weekly-cleanup-cron-logs'];
const DEDUP = '20261204200000_deduplica_crons_limpeza.sql'; // prefixo: tudo <= ele e historico

test('etapa 259: nenhuma migration agenda de novo os jobs de limpeza removidos', () => {
  // Arquivos anteriores a dedup sao ledger imutavel: ja rodaram e nunca
  // reexecutam. O que nao pode e uma migration NOVA reagendar os nomes.
  const ofensores = [];
  for (const f of readdirSync(MIG).filter((n) => n.endsWith('.sql') && n > DEDUP).sort()) {
    const t = readFileSync(join(MIG, f), 'utf8');
    for (const nome of REMOVIDOS) {
      if (new RegExp(`cron\\.schedule\\(\\s*'${nome}'`).test(t)) ofensores.push(`${f} -> ${nome}`);
    }
  }
  assert.deepEqual(ofensores, [], `migrations reagendando jobs deduplicados:\n${ofensores.join('\n')}`);
});

test('etapa 259: a migration de dedup desagenda os dois nomes antigos com guard', () => {
  const t = readFileSync(join(MIG, DEDUP), 'utf8');
  for (const nome of REMOVIDOS) {
    assert.ok(t.includes(`cron.unschedule('${nome}')`), `falta unschedule de ${nome}`);
    assert.ok(t.includes(`jobname = '${nome}'`), `falta o guard de existencia de ${nome}`);
  }
});

test('etapa 259: a doc de crons lista uma unica rotina por trabalho', () => {
  const t = readFileSync(join(REPO, 'docs', 'CRON_JOBS.md'), 'utf8');
  for (const nome of REMOVIDOS) {
    assert.ok(!t.includes(`| \`${nome}\` |`), `CRON_JOBS.md ainda lista ${nome}`);
  }
});