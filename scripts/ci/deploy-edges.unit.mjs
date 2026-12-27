// node --test scripts/ci/deploy-edges.unit.mjs
// Executa os `run` do deploy-edges.yml num repositorio git temporario, com `gh` e
// `supabase` falsos e um servidor local no lugar das edges.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

import {
  conditionAllows, conditionOf, jobOf, nestedValue, onlyStep, permission, runOf, stepsOf, valueOf,
} from './workflow-test-support.mjs';

const executar = promisify(execFile);
const aqui = (relativo) => fileURLToPath(new URL(relativo, import.meta.url));
const WORKFLOW = readFileSync(aqui('../../.github/workflows/deploy-edges.yml'), 'utf8');
const passos = stepsOf(jobOf(WORKFLOW, 'deploy'));
const passo = (id) => onlyStep(passos, (p) => valueOf(p, 'id') === id, id);
const volta = onlyStep(passos, (p) => runOf(p).includes('git worktree add'), 'volta atras');

let status = {};
let servidor;
let url;
const temporarios = [];

before(async () => {
  servidor = createServer((req, res) => {
    res.statusCode = status[req.url.split('/').pop()] ?? 404;
    res.end();
  });
  await new Promise((r) => servidor.listen(0, '127.0.0.1', r));
  url = `http://127.0.0.1:${servidor.address().port}`;
});

after(() => {
  servidor.close();
  for (const pasta of temporarios) rmSync(pasta, { recursive: true, force: true });
});

function escrever(raiz, caminho, conteudo) {
  mkdirSync(dirname(join(raiz, caminho)), { recursive: true });
  writeFileSync(join(raiz, caminho), conteudo);
}

// verde (ultimo run ok) -> anterior ao push (muda _shared) -> HEAD (so o front).
function cenario() {
  const raiz = mkdtempSync(join(tmpdir(), 'deploy-edges-'));
  temporarios.push(raiz);
  const repo = join(raiz, 'repo');
  const bin = join(raiz, 'bin');
  mkdirSync(repo, { recursive: true });
  const git = (...args) => execFileSync(
    'git',
    ['-c', 'user.name=t', '-c', 'user.email=t@t.invalid', '-c', 'commit.gpgsign=false', ...args],
    { cwd: repo, encoding: 'utf8' },
  ).trim();
  const commit = (mensagem) => {
    git('add', '-A');
    git('commit', '-qm', mensagem);
    return git('rev-parse', 'HEAD');
  };
  git('init', '-q');
  for (const script of ['edges-afetadas.mjs', 'edges-health-check.mjs', 'check-functions-config.mjs']) {
    mkdirSync(join(repo, 'scripts/ci'), { recursive: true });
    copyFileSync(aqui(script), join(repo, 'scripts/ci', script));
  }
  escrever(repo, 'supabase/config.toml', 'project_id = "x"\n');
  escrever(repo, 'supabase/functions/_shared/x.ts', 'export const v = "antigo";\n');
  for (const nome of ['a', 'b', 'geo-gateway']) {
    const importa = nome === 'geo-gateway' ? '' : "import '../_shared/x.ts';\n";
    escrever(repo, `supabase/functions/${nome}/index.ts`, `${importa}// antigo\n`);
  }
  const verde = commit('verde');
  escrever(repo, 'supabase/functions/_shared/x.ts', 'export const v = "novo";\n');
  const anterior = commit('muda _shared');
  escrever(repo, 'src/App.tsx', '// front\n');
  commit('front');

  const chamadas = join(raiz, 'chamadas');
  writeFileSync(chamadas, '');
  escrever(bin, 'gh', `#!/bin/sh\ncase "$*" in *status=success*) echo ${verde};; *) echo ${anterior};; esac\n`);
  escrever(bin, 'supabase', `#!/bin/sh\necho "$3 $(cat supabase/functions/_shared/x.ts)" >> "${chamadas}"\n`);
  chmodSync(join(bin, 'gh'), 0o755);
  chmodSync(join(bin, 'supabase'), 0o755);
  return { raiz, repo, bin, chamadas, verde, anterior };
}

// Roda o passo como o runner: `${{ }}` do env resolvido por `contexto`, `bash -e`.
async function rodar(c, step, contexto = {}, evento = 'push', pastaTemp) {
  const valores = {
    'github.token': 't',
    'github.event.before': c.anterior,
    'secrets.SUPABASE_SECRET_KEY': 'k',
    ...contexto,
  };
  const bloco = valueOf(step, 'env') ?? '';
  const env = {};
  for (const [, chave] of bloco.matchAll(/^(\w+):/gm)) {
    env[chave] = valueOf(bloco, chave, 0).replace(/\$\{\{\s*([\w.-]+)\s*\}\}/g, (_, nome) => {
      assert.ok(Object.hasOwn(valores, nome), `contexto nao simulado: ${nome}`);
      return valores[nome];
    });
  }
  const saida = join(c.raiz, 'github-output');
  writeFileSync(saida, '');
  const temp = pastaTemp ?? mkdtempSync(join(c.raiz, 'runner-'));
  const opcoes = {
    cwd: c.repo,
    env: {
      PATH: `${c.bin}:${process.env.PATH}`,
      HOME: c.raiz,
      SUPABASE_URL: url,
      PROJECT_REF: 'p',
      ESPERA_MS: '0',
      GITHUB_REPOSITORY: 'o/r',
      GITHUB_EVENT_NAME: evento,
      GITHUB_OUTPUT: saida,
      RUNNER_TEMP: temp,
      ...env,
    },
  };
  let codigo = 0;
  let log = '';
  try {
    const r = await executar('bash', ['-ec', runOf(step)], opcoes);
    log = r.stdout + r.stderr;
  } catch (erro) {
    codigo = erro.code;
    log = erro.stdout + erro.stderr;
  }
  const outputs = Object.fromEntries(
    readFileSync(saida, 'utf8').split('\n').filter(Boolean).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]),
  );
  // runner descartavel por padrao; com pastaTemp quem chama simula o runner persistente
  if (!pastaTemp) {
    rmSync(temp, { recursive: true, force: true });
    execFileSync('git', ['worktree', 'prune'], { cwd: c.repo });
  }
  return { codigo, log, outputs, chamadas: readFileSync(c.chamadas, 'utf8') };
}

// afetadas -> linha de base -> (deploy) -> health check, com o estado das edges antes e depois.
async function publicar(c, { antes, depois }) {
  const afetadas = await rodar(c, passo('afetadas'));
  assert.equal(afetadas.codigo, 0, afetadas.log);
  const contexto = {
    'steps.afetadas.outputs.base': afetadas.outputs.base,
    'steps.afetadas.outputs.edges': afetadas.outputs.edges,
  };
  status = antes;
  const linhaDeBase = await rodar(c, passo('antes'), contexto);
  assert.equal(linhaDeBase.codigo, 0, linhaDeBase.log);
  contexto['steps.antes.outputs.falhavam'] = linhaDeBase.outputs.falhavam;
  status = depois;
  const health = await rodar(c, passo('health'), contexto);
  contexto['steps.health.outputs.falharam'] = health.outputs.falharam ?? '';
  return { afetadas, linhaDeBase, health, contexto };
}

const NO_AR = { a: 204, b: 204, 'geo-gateway': 204 };

test('base e o ultimo run verde, nao o commit anterior ao push', async () => {
  const c = cenario();
  const r = await rodar(c, passo('afetadas'));
  assert.equal(r.outputs.base, c.verde);
  assert.equal(r.outputs.edges, 'a b');
});

test('dispatch manual confere todas, mesmo sem diff de edge', async () => {
  const c = cenario();
  const r = await rodar(c, passo('afetadas'), {}, 'workflow_dispatch');
  assert.equal(r.outputs.edges, 'a b geo-gateway');
});

test('volta so a edge que respondia e parou, com o codigo do SHA anterior', async () => {
  const c = cenario();
  const { health, contexto } = await publicar(c, { antes: NO_AR, depois: { ...NO_AR, b: 503 } });
  assert.equal(health.codigo, 1, health.log);
  assert.equal(health.outputs.falharam, 'b');

  status = NO_AR;
  const r = await rodar(c, volta, { ...contexto, 'steps.deploy.outcome': 'success' });
  assert.equal(r.codigo, 0, r.log);
  assert.equal(r.chamadas, 'b export const v = "antigo";\n');
});

test('edge que ja nao respondia antes vira aviso e nao dispara a volta', async () => {
  const c = cenario();
  const quebrada = { ...NO_AR, a: 503 };
  const { health } = await publicar(c, { antes: quebrada, depois: quebrada });
  assert.equal(health.codigo, 0, health.log);
  assert.equal(health.outputs.falharam, undefined);
  assert.match(health.log, /::warning::edges que ja nao respondiam antes do deploy: a/);
});

test('publicacao parcial: volta todas as afetadas', async () => {
  const c = cenario();
  status = NO_AR;
  const r = await rodar(c, volta, {
    'steps.afetadas.outputs.base': c.verde,
    'steps.afetadas.outputs.edges': 'a b',
    'steps.antes.outputs.falhavam': '',
    'steps.health.outputs.falharam': '',
    'steps.deploy.outcome': 'failure',
  });
  assert.equal(r.codigo, 0, r.log);
  assert.equal(r.chamadas, 'a export const v = "antigo";\nb export const v = "antigo";\n');
});

test('runner persistente: a segunda volta atras reusa o mesmo RUNNER_TEMP', async () => {
  const c = cenario();
  status = NO_AR;
  const temp = join(c.raiz, 'runner-fixo');
  const contexto = {
    'steps.afetadas.outputs.base': c.verde,
    'steps.afetadas.outputs.edges': 'a',
    'steps.antes.outputs.falhavam': '',
    'steps.deploy.outcome': 'failure',
    'steps.health.outputs.falharam': '',
  };
  for (const vez of ['primeira', 'segunda']) {
    // o runner limpa a pasta entre jobs, mas o registro do worktree fica no repositorio
    rmSync(temp, { recursive: true, force: true });
    mkdirSync(temp);
    const r = await rodar(c, volta, contexto, 'push', temp);
    assert.equal(r.codigo, 0, `${vez}: ${r.log}`);
  }
});

test('sem versao anterior para nenhuma: erro explicito, sem health check', async () => {
  const c = cenario();
  status = {};
  const r = await rodar(c, volta, {
    'steps.afetadas.outputs.base': c.verde,
    'steps.afetadas.outputs.edges': 'nova',
    'steps.antes.outputs.falhavam': '',
    'steps.health.outputs.falharam': 'nova',
    'steps.deploy.outcome': 'success',
  });
  assert.equal(r.codigo, 1);
  assert.match(r.log, /::error::nada foi republicado/);
  assert.doesNotMatch(r.log, /nenhuma edge afetada|voltou para/);
  assert.equal(r.chamadas, '');
});

test('condicao da volta: deploy, health ou smoke do geo-gateway afetado', () => {
  const geo = "contains(format(' {0} ', steps.afetadas.outputs.edges), ' geo-gateway ')";
  const condicao = conditionOf(volta);
  assert.ok(condicao.includes(geo), 'smoke so volta atras com o geo-gateway afetado');
  const vale = (extra) => conditionAllows(condicao.replace(geo, 'afeta_geo'), {
    'failure()': true,
    'steps.afetadas.outputs.edges': 'a b',
    'steps.deploy.outcome': 'success',
    'steps.health.outputs.falharam': '',
    'steps.smoke.outcome': 'skipped',
    afeta_geo: false,
    ...extra,
  });
  assert.equal(vale({}), false);
  assert.equal(vale({ 'steps.deploy.outcome': 'failure' }), true);
  assert.equal(vale({ 'steps.health.outputs.falharam': 'a' }), true);
  assert.equal(vale({ 'steps.smoke.outcome': 'failure' }), false);
  assert.equal(vale({ 'steps.smoke.outcome': 'failure', afeta_geo: true }), true);
  assert.equal(vale({ 'failure()': false, 'steps.deploy.outcome': 'failure' }), false);
});

test('permissoes minimas, historico completo e ordem dos passos', () => {
  assert.equal(permission(WORKFLOW, 'contents', 0), 'read');
  assert.equal(permission(WORKFLOW, 'actions', 0), 'read');
  assert.doesNotMatch(WORKFLOW, /:\s*write\b/);

  const checkout = onlyStep(passos, (p) => p.includes('uses: actions/checkout@'), 'checkout');
  assert.equal(nestedValue(checkout, 'with', 'fetch-depth'), '0');

  const indice = (id) => passos.indexOf(passo(id));
  assert.ok(indice('afetadas') < indice('antes') && indice('antes') < indice('deploy'));
  assert.ok(indice('deploy') < indice('health') && indice('health') < indice('smoke'));
  assert.equal(passos.indexOf(volta), passos.length - 1);
});
