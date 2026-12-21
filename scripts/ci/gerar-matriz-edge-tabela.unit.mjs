import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  extrairFromVariavel,
  extrairRpcs,
  extrairSqlCru,
  extrairTabelas,
  montarExtras,
  montarMatriz,
  renderizar,
} from './gerar-matriz-edge-tabela.mjs';

const SCRIPT = fileURLToPath(new URL('./gerar-matriz-edge-tabela.mjs', import.meta.url));
const RAIZ = fileURLToPath(new URL('../..', import.meta.url));

function criarFuncoesFalsas() {
  const dir = mkdtempSync(path.join(tmpdir(), 'edge-matriz-'));
  mkdirSync(path.join(dir, 'fn-a'));
  mkdirSync(path.join(dir, 'fn-b'));
  mkdirSync(path.join(dir, '_shared'));
  writeFileSync(
    path.join(dir, 'fn-a', 'index.ts'),
    "await sb.from('orders').select();\nawait sb\n  .from(\"tracking_events\").insert({});\nawait sb.storage.from('pod_bucket').upload('k', new Blob());\n",
  );
  writeFileSync(path.join(dir, 'fn-a', 'index.test.ts'), "sb.from('ignorada')");
  writeFileSync(path.join(dir, 'fn-b', 'index.ts'), "sb.from('orders'); sb.from('profiles');");
  writeFileSync(path.join(dir, '_shared', 'x.ts'), "sb.from('shared_nao_conta')");
  return dir;
}

test('extrai tabela de .from() e ignora storage.from()', () => {
  assert.deepEqual([...extrairTabelas("sb.from('a'); sb.storage.from('b');")], ['a']);
});

test('extrai rpc() literal e ignora rpc() com nome em variável', () => {
  const fonte =
    "await sb.rpc('add_job', { p_type: 'x' }); await sb.rpc(\"claim_alert_notification\"); await sb.rpc(fn, args);";
  assert.deepEqual([...extrairRpcs(fonte)], ['add_job', 'claim_alert_notification']);
});

test('from(expressao) sem literal é anotado à parte e não vira tabela', () => {
  const fonte = "sb.from(payload.table).select(); sb.from('orders'); sb.storage.from('bucket');";
  assert.deepEqual([...extrairFromVariavel(fonte)], ['payload.table']);
  assert.deepEqual([...extrairTabelas(fonte)], ['orders']);
});

test('SQL cru em template ou .sql() é acusado', () => {
  assert.equal(extrairSqlCru('await db.sql`SELECT * FROM orders WHERE id = ${id}`').length, 1);
  assert.equal(extrairSqlCru('await db.sql("UPDATE orders SET status = $1")').length, 1);
  assert.equal(extrairSqlCru("sb.from('orders').select('id')").length, 0);
});

test('matriz com extras: colunas novas e seção Por RPC', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'edge-matriz-'));
  mkdirSync(path.join(dir, 'fn-x'));
  writeFileSync(
    path.join(dir, 'fn-x', 'index.ts'),
    "await sb.from('orders'); await sb.rpc('add_job', {}); await sb.from(payload.table);",
  );
  const md = renderizar(montarMatriz(dir), montarExtras(dir));
  assert.match(md, /\| `fn-x` \| `orders` \| `add_job` \| `payload\.table` \| — \|/);
  assert.match(md, /\| `add_job` \| `fn-x` \|/);
  assert.match(md, /\| `fn-x` \| `payload\.table` \|/);
  assert.match(md, /Nenhuma edge usa SQL cru\./);
});

test('matriz de 2 funções falsas lista as tabelas certas (teste e _shared fora)', () => {
  assert.deepEqual([...montarMatriz(criarFuncoesFalsas())], [
    ['fn-a', ['orders', 'tracking_events']],
    ['fn-b', ['orders', 'profiles']],
  ]);
});

test('markdown cruza função x tabela nos dois sentidos', () => {
  const md = renderizar(montarMatriz(criarFuncoesFalsas()));
  assert.match(md, /\| `fn-a` \| `orders`, `tracking_events` \|/);
  assert.match(md, /\| `orders` \| `fn-a`, `fn-b` \|/);
  assert.doesNotMatch(md, /ignorada|shared_nao_conta|pod_bucket/);
});

test('função sem tabela aparece com "—"', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'edge-matriz-'));
  mkdirSync(path.join(dir, 'fn-c'));
  writeFileSync(path.join(dir, 'fn-c', 'index.ts'), 'export default () => new Response("ok");');
  assert.match(renderizar(montarMatriz(dir)), /\| `fn-c` \| — \|/);
});

test('--check sai 0 no repositório real depois de gerar', () => {
  assert.equal(spawnSync(process.execPath, [SCRIPT], { cwd: RAIZ, encoding: 'utf8' }).status, 0);
  const r = spawnSync(process.execPath, [SCRIPT, '--check'], { cwd: RAIZ, encoding: 'utf8' });
  assert.equal(r.status, 0, `${r.stdout}${r.stderr}`);
});

test('as 27 funções reais do repo entram na matriz', () => {
  const matriz = montarMatriz(path.join(RAIZ, 'supabase/functions'));
  assert.ok(matriz.has('lalamove-webhook'));
  assert.ok(matriz.has('job-worker'));
  assert.ok(!matriz.has('_shared'));
});

test('RPCs reais aparecem: escalate-alerts e check-external-api deixam de ficar sem dependência', () => {
  const dir = path.join(RAIZ, 'supabase/functions');
  const extras = montarExtras(dir);
  assert.ok(extras.get('escalate-alerts').rpcs.includes('get_pending_escalations'));
  assert.ok(extras.get('check-external-api').rpcs.includes('geo_usage_increment'));
  assert.ok(extras.get('external-companies').fromVariavel.includes('config.table'));
  const md = renderizar(montarMatriz(dir), extras);
  assert.match(md, /\| `get_pending_escalations` \| `escalate-alerts` \|/);
  assert.match(md, /\| `geo_usage_increment` \| `check-external-api`, `geo-gateway` \|/);
});
