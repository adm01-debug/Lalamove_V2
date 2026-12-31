import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { conditionAllows, conditionOf, jobOf, runOf, stepsOf } from './workflow-test-support.mjs';

const DIR = fileURLToPath(new URL('../../.github/workflows/', import.meta.url));
const FONTE = readFileSync(join(DIR, 'avisa-falha.yml'), 'utf8');
const SCRIPT = runOf(stepsOf(jobOf(FONTE, 'avisa'))[0]);
const TITULO = 'Workflow falhando na main: CI/CD';

// `gh` de mentira: responde os GETs a partir de GH_FIXTURE e anota as escritas.
// Sem extensao nos dois arquivos, o Node 24 le `gh` como ES module e
// `require` estoura ('require is not defined in ES module scope'). O .cjs
// fixa CommonJS nos dois lados, sem depender da versao do Node.
const GH = `#!/usr/bin/env node
import fs from 'node:fs';
const args = process.argv.slice(2);
const fx = JSON.parse(process.env.GH_FIXTURE);
const rota = args.find((a) => a.startsWith('repos/'));
const out = (v) => process.stdout.write(typeof v === 'string' ? v + '\\n' : JSON.stringify(v) + '\\n');
if (args.includes('-f')) {
  const campos = Object.fromEntries(args.flatMap((a, i) => (args[i - 1] === '-f' ? [a.split(/=(.*)/s).slice(0, 2)] : [])));
  fs.appendFileSync(process.env.GH_LOG, JSON.stringify({ rota, campos }) + '\\n');
} else if (/\\/workflows\\/7\\/runs/.test(rota)) fx.runs.forEach(out);
else if (/check-runs\\//.test(rota)) (fx.notas[/check-runs\\/(\\d+)/.exec(rota)[1]] ?? []).forEach(out);
else if (/\\/jobs/.test(rota)) fx.jobs[/runs\\/(\\d+)/.exec(rota)[1]].forEach(out);
else if (/\\/actions\\/runs\\//.test(rota)) out(fx.evento);
else if (/issues\\?labels=/.test(rota)) out(fx.issues);
else process.exit(1);
`;

const run = (id, conclusion, extra = {}) => ({
  id,
  conclusion,
  run_attempt: 1,
  created_at: `2026-12-26T10:00:0${id}Z`,
  head_branch: 'main',
  head_repository: { full_name: 'o/r' },
  event: 'push',
  head_sha: 'abcdef1234567',
  html_url: `https://github.com/o/r/actions/runs/${id}`,
  ...extra,
});

const job = (name, conclusion, steps = []) => ({ name, conclusion, steps });
// Job que chegou a rodar e foi cancelado; `notas` leva as mensagens do check run dele.
const cancelado = (id, name) => ({ id, name, conclusion: 'cancelled', steps: [{ name: 'x', conclusion: 'cancelled' }] });
// Textos copiados da API (job 160664828799, run 51957310465).
const ESTOURO = ['The job has exceeded the maximum execution time of 15m0s', 'The operation was canceled.'];
const CONCORRENCIA = ['Canceling since a higher priority waiting request for eNe exists', 'The operation was canceled.'];

// Sem `jobs`, cada run tem um unico job `build` com a conclusao do run.
function rodar({ runs, evento = runs[0], aberta = false, pendentes = [], jobs = {}, notas = {}, nome = 'CI/CD' }) {
  const tmp = mkdtempSync(join(tmpdir(), 'avisa-'));
  const dirDoGh = mkdtempSync(join(tmpdir(), 'avisa-bin-'));
  try {
    // O `gh` de mentira e um `.mjs` com sufixo: sem ele, o node le o arquivo sem
    // extensao como ESM quando ha um `package.json` `"type": "module"` num
    // diretorio anterior (o `/tmp` deste ambiente tem um, de outro projeto) e o
    // shebang quebra — era o que reprovava o job "test" dos PRs. O PATH so acha
    // o nome exato `gh`, entao um `sh` de uma linha repassa os argumentos.
    writeFileSync(join(dirDoGh, 'gh.mjs'), GH);
    writeFileSync(join(dirDoGh, 'gh'), '#!/bin/sh\nexec node "$(dirname "$0")/gh.mjs" "$@"\n');
    chmodSync(join(dirDoGh, 'gh.mjs'), 0o755);
    chmodSync(join(dirDoGh, 'gh'), 0o755);
    const log = join(tmp, 'log');
    writeFileSync(log, '');
    const corpo = `Último run com falha: antigo\n<!-- pendentes:${JSON.stringify(pendentes)} -->`;
    const porRun = Object.fromEntries([...runs, evento].map((x) => [x.id, [job('build', x.conclusion)]]));
    const r = spawnSync('bash', ['-c', SCRIPT.replace(/\bgh /g, 'gh.cjs ')], {
      encoding: 'utf8',
      env: {
        PATH: `${dirDoGh}${delimiter}${process.env.PATH}`,
        GH_LOG: log,
        GH_FIXTURE: JSON.stringify({
          runs,
          evento,
          jobs: { ...porRun, ...jobs },
          notas,
          issues: aberta ? [{ number: 9, title: `Workflow falhando na main: ${nome}`, body: corpo }] : [],
        }),
        REPO: 'o/r',
        WORKFLOW_ID: '7',
        WORKFLOW_NOME: nome,
        RUN_ID: String(evento.id),
      },
    });
    assert.equal(r.status, 0, r.stderr);
    return readFileSync(log, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l));
  } finally {
    rmSync(tmp, { recursive: true, force: true });
    rmSync(dirDoGh, { recursive: true, force: true });
  }
}

const rotas = (escritas) => escritas.map((e) => e.rota);
const COMENTAR = 'repos/o/r/issues/9/comments';
const ISSUE = 'repos/o/r/issues/9';
const pendentesDe = (escrita) => JSON.parse(/<!-- pendentes:(.*) -->/.exec(escrita.campos.body)[1]);
const fechou = (escritas) => escritas.some((e) => e.campos.state === 'closed');

test('todo workflow vigiado existe com esse name:', () => {
  const nomes = readdirSync(DIR).map((f) => /^name:\s*(.+?)\s*$/m.exec(readFileSync(join(DIR, f), 'utf8'))?.[1]);
  const lista = /^ {4}workflows:\n((?: {6}- .*\n)+)/m.exec(FONTE)[1];
  const vigiados = [...lista.matchAll(/- '(.+)'/g)].map((m) => m[1]);
  assert.equal(vigiados.length, 8);
  assert.deepEqual(vigiados.filter((n) => !nomes.includes(n)), []);
});

test('o job so roda para run do proprio repo, fora de PR, que passou ou falhou', () => {
  const expressao = conditionOf(jobOf(FONTE, 'avisa'), 4);
  const lista = /contains\(fromJSON\('(.+?)'\), github\.event\.workflow_run\.conclusion\)/.exec(expressao);
  const aceitas = JSON.parse(lista[1]);
  const roda = (conclusao, { repo = 'o/r', evento = 'push' } = {}) =>
    conditionAllows(expressao.replace(lista[0], 'aceita'), {
      'github.event.workflow_run.head_repository.full_name': repo,
      'github.repository': 'o/r',
      'github.event.workflow_run.event': evento,
      aceita: aceitas.includes(conclusao),
    });
  for (const c of ['success', 'failure', 'timed_out', 'startup_failure', 'cancelled']) assert.ok(roda(c), c);
  assert.ok(!roda('skipped'));
  assert.ok(!roda('failure', { repo: 'fork/r' }));
  assert.ok(!roda('failure', { evento: 'pull_request' }));
});

test('falha sem issue aberta cria a issue com mencao e os jobs que falharam', () => {
  const jobs = { 2: [job('lint', 'failure'), job('geo', 'cancelled'), job('build', 'skipped'), job('security', 'success')] };
  const escritas = rodar({ runs: [run(2, 'failure'), run(1, 'success')], jobs });
  assert.deepEqual(rotas(escritas), ['repos/o/r/labels', 'repos/o/r/issues']);
  assert.equal(escritas[1].campos.title, TITULO);
  assert.match(escritas[1].campos.body, /^@adm01-debug [\s\S]*commit `abcdef1`/);
  assert.deepEqual(pendentesDe(escritas[1]), ['geo', 'lint']);
  assert.deepEqual(pendentesDe(rodar({ runs: [run(1, 'startup_failure')], jobs: { 1: [] } })[1]), []);
});

test('falha repetida so edita o corpo; job novo comenta', () => {
  const runs = [run(2, 'failure')];
  const repetida = rodar({ runs, aberta: true, pendentes: ['build'] });
  assert.deepEqual(rotas(repetida), [ISSUE]);
  assert.match(repetida[0].campos.body, /actions\/runs\/2 /);
  const nova = rodar({ runs, aberta: true, pendentes: ['lint'], jobs: { 2: [job('lint', 'success'), job('build', 'failure')] } });
  assert.deepEqual(rotas(nova), [COMENTAR, ISSUE]);
  assert.match(nova[0].campos.body, /build/);
  assert.deepEqual(pendentesDe(nova[1]), ['build']);
});

test('sucesso fecha a issue aberta e nao faz nada sem ela', () => {
  const runs = [run(2, 'success'), run(1, 'failure')];
  const escritas = rodar({ runs, aberta: true, pendentes: ['build', 'job-renomeado'] });
  assert.deepEqual(rotas(escritas), [COMENTAR, ISSUE]);
  assert.ok(fechou(escritas));
  assert.deepEqual(rodar({ runs }), []);
});

test('job que falhou e foi pulado no run verde mantem a issue aberta', () => {
  const runs = [run(2, 'success')];
  const jobs = { 2: [job('banco', 'skipped'), job('tipos', 'success')] };
  const escritas = rodar({ runs, aberta: true, pendentes: ['banco', 'tipos'], jobs });
  assert.deepEqual(rotas(escritas), [ISSUE]);
  assert.deepEqual(pendentesDe(escritas[0]), ['banco']);
  assert.match(escritas[0].campos.body, /Último run com falha: antigo/);
  assert.ok(fechou(rodar({ runs, aberta: true, pendentes: ['banco'], jobs: { 2: [job('banco', 'success')] } })));
});

test('run vermelho sem job nenhum nao apaga os pendentes', () => {
  const escritas = rodar({ runs: [run(2, 'failure')], aberta: true, pendentes: ['banco'], jobs: { 2: [] } });
  assert.deepEqual(rotas(escritas), [ISSUE]);
  assert.deepEqual(pendentesDe(escritas[0]), ['banco']);
});

test('dry run do Apply Migrations nao fecha alerta de apply', () => {
  const nome = 'Apply Migrations (manual)';
  assert.match(readFileSync(join(DIR, 'apply-migrations.yml'), 'utf8'), /^ {6}- name: Aplicar arquivos$/m);
  const com = (conclusion) => ({
    nome,
    runs: [run(2, 'success')],
    aberta: true,
    pendentes: ['apply'],
    jobs: { 2: [job('apply', 'success', [{ name: 'Aplicar arquivos', conclusion }])] },
  });
  assert.deepEqual(rodar(com('skipped')), []);
  assert.ok(fechou(rodar(com('success'))));
});

test('run antigo, cancelado ou de PR nao muda o estado', () => {
  const sucessoAtrasado = { runs: [run(3, 'failure'), run(1, 'success')], evento: run(1, 'success') };
  assert.deepEqual(rodar(sucessoAtrasado).at(-1).campos.title, TITULO);
  assert.ok(!fechou(rodar({ ...sucessoAtrasado, aberta: true, pendentes: ['build'] })));
  const ignorados = [run(4, 'cancelled'), run(3, 'failure', { event: 'pull_request' }), run(2, 'success')];
  assert.deepEqual(rodar({ runs: ignorados, evento: run(2, 'success') }), []);
  assert.deepEqual(rodar({ runs: [run(2, 'cancelled'), run(1, 'cancelled')], aberta: true }), []);
});

test('evento ainda fora da listagem (ou desatualizado nela) conta', () => {
  const escritas = rodar({ runs: [run(2, 'success')], evento: run(2, 'failure', { run_attempt: 2 }), jobs: { 2: [job('build', 'failure')] } });
  assert.equal(escritas.at(-1).rota, 'repos/o/r/issues');
  assert.equal(rodar({ runs: [run(1, 'success')], evento: run(2, 'failure') }).at(-1).rota, 'repos/o/r/issues');
});

test('cancelado por timeout-minutes avisa so com o job que estourou', () => {
  const jobs = { 2: [cancelado(21, 'guardas'), cancelado(22, 'geo'), job('lint', 'success')] };
  const escritas = rodar({ runs: [run(2, 'cancelled'), run(1, 'success')], jobs, notas: { 21: ESTOURO, 22: CONCORRENCIA } });
  assert.deepEqual(rotas(escritas), ['repos/o/r/labels', 'repos/o/r/issues']);
  assert.match(escritas[1].campos.body, /`timed_out`/);
  assert.deepEqual(pendentesDe(escritas[1]), ['guardas']);
  const antiga = ['The job running on runner GitHub Actions 2 has exceeded the maximum execution time of 360 minutes.'];
  assert.equal(rodar({ runs: [run(2, 'cancelled')], jobs, notas: { 22: antiga } }).at(-1).rota, 'repos/o/r/issues');
});

test('cancelado por concorrencia ou a mao nao abre, nao fecha nem reabre', () => {
  const runs = [run(2, 'cancelled'), run(1, 'failure')];
  const jobs = { 2: [cancelado(21, 'build'), { ...job('fila', 'cancelled'), id: 22 }] };
  assert.deepEqual(rodar({ runs, jobs, notas: { 21: CONCORRENCIA, 22: ESTOURO } }), []);
  assert.deepEqual(rodar({ runs, jobs, aberta: true, pendentes: ['build'] }), []);
});

test('timeout mais recente vale mesmo com evento antigo e cancelamento depois dele', () => {
  const runs = [run(3, 'cancelled'), run(2, 'cancelled'), run(1, 'success')];
  const jobs = { 3: [cancelado(31, 'build')], 2: [cancelado(21, 'build')] };
  const notas = { 31: CONCORRENCIA, 21: ESTOURO };
  const escritas = rodar({ runs, evento: run(1, 'success'), aberta: true, pendentes: ['build'], jobs, notas });
  assert.deepEqual(rotas(escritas), [ISSUE]);
  assert.match(escritas[0].campos.body, /actions\/runs\/2 /);
});
