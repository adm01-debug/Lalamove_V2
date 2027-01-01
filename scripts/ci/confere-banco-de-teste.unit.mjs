// E212: a guarda so sai com 0 quando o banco do teste e diferente do de producao.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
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

// Sem --producao e sem a variavel: a guarda cai no project_id de supabase/config.toml.
function rodaComAmbiente(url, variavel) {
  const env = { ...process.env, GITHUB_STEP_SUMMARY: '' };
  if (variavel === undefined) delete env.SUPABASE_PROJECT_REF;
  else env.SUPABASE_PROJECT_REF = variavel;
  try {
    const saida = execFileSync(process.execPath, [script, 'e2e', `--url=${url}`], { encoding: 'utf8', env });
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
  const r = rodaComAmbiente(`https://${TESTE}.supabase.co`, '');
  assert.equal(r.codigo, 1);
});

test('sem --producao nem variavel: le o project_id de supabase/config.toml', () => {
  const config = readFileSync(new URL('../../supabase/config.toml', import.meta.url), 'utf8');
  const prod = /^\s*project_id\s*=\s*"([a-z0-9]+)"/m.exec(config)?.[1];
  assert.ok(prod, 'supabase/config.toml precisa ter project_id');
  const r = rodaComAmbiente(`https://${TESTE}.supabase.co`, undefined);
  assert.equal(r.codigo, 0);
  assert.match(r.saida, /DIFERENTE/);
  const r2 = rodaComAmbiente(`https://${prod}.supabase.co`, undefined);
  assert.equal(r2.codigo, 3);
  assert.match(r2.saida, /IGUAL/);
});

test('url ilegivel: nao aprova por omissao', () => {
  const r = roda('', PROD);
  assert.equal(r.codigo, 2);
});
