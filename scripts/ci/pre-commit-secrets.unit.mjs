// Guarda local de segredos (scripts/pre-commit-secrets.sh): o padrao generico
// recusava nome de funcao longo que ja estava na main e obrigava a pular a guarda
// inteira. Aqui ela roda de verdade, em repositorios temporarios. As chaves sao
// inventadas e montadas em pedacos, para o proprio teste nao parecer um vazamento.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const GUARDA = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'pre-commit-secrets.sh');
const ARQUIVO = 'supabase/functions/exemplar/index.ts';
const pastas = [];
after(() => pastas.forEach((p) => rmSync(p, { recursive: true, force: true })));

/** Roda a guarda com `depois` no commit; `main` e o arquivo em origin/main (null = sem origin/main). */
function rodar({ main = null, depois, arquivo = ARQUIVO }) {
  const repo = mkdtempSync(path.join(tmpdir(), 'guarda-segredos-'));
  pastas.push(repo);
  const git = (...args) =>
    execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t.invalid', '-c', 'core.hooksPath=/dev/null', ...args], { cwd: repo });
  const gravar = (nome, conteudo) => {
    mkdirSync(path.dirname(path.join(repo, nome)), { recursive: true });
    writeFileSync(path.join(repo, nome), conteudo);
    git('add', nome);
  };
  git('init', '-q');
  gravar('base.txt', 'base\n');
  if (main !== null) gravar(ARQUIVO, main);
  git('commit', '-q', '-m', 'base');
  if (main !== null) git('update-ref', 'refs/remotes/origin/main', 'HEAD');
  gravar(arquivo, depois);
  const r = spawnSync('bash', [GUARDA], { cwd: repo, encoding: 'utf8' });
  return { barrou: r.status === 1, passou: r.status === 0, saida: r.stdout + r.stderr };
}

// As linhas reais que barravam a edicao desta funcao (nomes longos ja na main).
const FUNCAO = path.resolve(path.dirname(GUARDA), '..', 'supabase/functions/lalamove-api/index.ts');
const NOMES = readFileSync(FUNCAO, 'utf8').split('\n').filter((l) => /[a-zA-Z0-9]{32}/.test(l)).join('\n');
const [NOME] = NOMES.match(/[a-zA-Z0-9]{32,}/);

const COM_NUMERO = ['a8Kd03Lq', 'Zp71VbNc', '55RtYw2E', 'mX90sHj4'].join('');
const SEM_NUMERO = ['QwErTyUi', 'OpAsDfGh', 'JkLzXcVb', 'NmQaZwSx'].join('');

test('nome longo que ja esta na main passa', () => {
  assert.ok(rodar({ main: `${NOMES}\n`, depois: `${NOMES}\nconst novo = 1;\n` }).passou);
});

test('chave nova e barrada, com e sem numero, mesmo ao lado dos nomes antigos', () => {
  for (const chave of [COM_NUMERO, SEM_NUMERO]) {
    const r = rodar({ main: `${NOMES}\n`, depois: `${NOMES}\nconst c = '${chave}';\n` });
    assert.ok(r.barrou, chave);
    assert.ok(r.saida.includes(chave));
    assert.ok(!r.saida.includes(NOME), 'o aviso aponta so a palavra nova');
  }
});

test('palavra nova que contem um nome antigo, ou e parte dele, continua barrada', () => {
  const longa = `${NOME}${COM_NUMERO.slice(0, 8)}`;
  assert.ok(rodar({ main: `${NOME}()\n`, depois: `${NOME}()\n${longa}\n` }).barrou);
  assert.ok(rodar({ main: `${longa}\n`, depois: `${longa}\n${longa.slice(0, NOME.length + 2)}\n` }).barrou);
});

test('a excecao vale so para o mesmo arquivo', () => {
  assert.ok(rodar({ main: `${NOMES}\n`, depois: `${NOMES}\n`, arquivo: 'src/outro.ts' }).barrou);
});

test('sem origin/main barra como antes', () => {
  assert.ok(rodar({ depois: `${NOMES}\n` }).barrou);
});

test('formato conhecido e barrado mesmo que ja esteja na main', () => {
  const l = (n) => COM_NUMERO.repeat(3).slice(0, n);
  const hex = '0f1e2d3c4b5a69788796'.repeat(2);
  const chaves = {
    pk_prod_: `pk_${'prod'}_${l(20)}`,
    sk_prod_: `sk_${'prod'}_${l(20)}`,
    sb_publishable_: `sb_${'publishable'}_${l(24)}`,
    sb_secret_: `sb_${'secret'}_${l(24)}`,
    sbp_: `sb${'p'}_${hex}`,
    'sk-': `s${'k'}-${l(24)}`,
    sk_live_: `sk_${'live'}_${l(24)}`,
    sk_test_: `sk_${'test'}_${l(24)}`,
    pk_live_: `pk_${'live'}_${l(24)}`,
    AKIA: `AK${'IA'}QWERTYUIOPASDFGH`,
    ghp_: `gh${'p'}_${l(36)}`,
    gho_: `gh${'o'}_${l(36)}`,
    github_pat_: `github_${'pat'}_${l(22)}_${l(59)}`,
    'xox[': `xo${'xb'}-1234567890-${l(12)}`,
    eyJhbGci: `${'eyJhbGciOiJIUzI1NiIs'}${'InR5cCI6IkpXVCJ9'}.${l(20)}.${l(20)}`,
    password: `pass${'word'}: "${l(10)}"`,
    'secret\\s': `sec${'ret'}: "${l(10)}"`,
    'api[_-]': `api${'_key'}: "${SEM_NUMERO.slice(0, 18)}"`,
    'private[': `private${'_key'}`,
    'BEGIN RSA': `BEGIN ${'RSA PRIVATE'} KEY`,
    'BEGIN OPENSSH': `BEGIN ${'OPENSSH PRIVATE'} KEY`,
  };
  for (const [padrao, chave] of Object.entries(chaves)) {
    const conteudo = `valor ${chave}\n`;
    const r = rodar({ main: conteudo, depois: `${conteudo}outra linha\n` });
    assert.ok(r.barrou, `${padrao} passou`);
    assert.ok(r.saida.includes(`Pattern: ${padrao}`), `${padrao} barrado por outro motivo:\n${r.saida}`);
  }
});
