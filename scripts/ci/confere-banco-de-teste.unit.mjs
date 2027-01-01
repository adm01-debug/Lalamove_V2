// E212: a guarda so sai com 0 quando o banco do teste e diferente do de producao.
import { execFileSync } from 'node:child_process';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('./confere-banco-de-teste.mjs', import.meta.url));
const PROD = 'aaaaprodrefaaaaaprod';
const TESTE = 'zzzztestrefzzzztest';

function roda(url, producao) {
  try {
    const saida = execFileSync(process.execPath, [script, 'e2e', `--url=${url}`, `--producao=${producao}`], {
      encoding: 'utf8', env: { ...process.env, GITHUB_STEP_SUMMARY: '' },
    });
    return { codigo: 0, saida };
  } catch (e) {
    return { codigo: e.status, saida: `${e.stdout ?? ''}${e.stderr ?? ''}` };
  }
}

test('banco de teste diverge da producao: passa e diz DIFERENTE', () => {
  const r = roda(`https://${TESTE}.supabase.co`, PROD);
  assert.equal(r.codigo, 0);
  assert.match(r.saida, /DIFERENTE/);
  assert.doesNotMatch(r.saida, new RegExp(TESTE));
});

test('banco igual ao de producao: barra e diz IGUAL', () => {
  const r = roda(`https://${PROD}.supabase.co`, PROD);
  assert.equal(r.codigo, 3);
  assert.match(r.saida, /IGUAL/);
  assert.doesNotMatch(r.saida, new RegExp(PROD));
});

test('ref de producao ausente: nao aprova por omissao', () => {
  const r = roda(`https://${TESTE}.supabase.co`, '');
  assert.equal(r.codigo, 1);
});

test('url ilegivel: nao aprova por omissao', () => {
  const r = roda('', PROD);
  assert.equal(r.codigo, 2);
});
