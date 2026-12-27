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

/**
 * Roda a guarda com `depois` no commit; `main` e o arquivo em origin/main (null = sem
 * origin/main). `mexer` faz o que o caso precisar antes da guarda (renomear, mudar o disco).
 */
function rodar({ main = null, depois = null, arquivo = ARQUIVO, mexer = () => {} }) {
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
  if (depois !== null) gravar(arquivo, depois);
  mexer({ git, gravar, disco: (nome, conteudo) => writeFileSync(path.join(repo, nome), conteudo) });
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

// Montada em pedacos pelo mesmo motivo das chaves la de cima.
const SENHA = `pass${'word'}`;
const comSenha = (valor, aspas = "'") => `const c = { ${SENHA}: ${aspas}${valor}${aspas} };`;

test('valor entre aspas simples ou duplas e barrado, seja qual for o caractere', () => {
  for (const nome of [SENHA, `sec${'ret'}`, `api${'_key'}`, `api${'Key'}`.toLowerCase()]) {
    for (const aspas of ["'", '"']) {
      for (const valor of ['Abcdefgh-ijklmnop', 'x2x7-27x2-7x2x-7272']) {
        const r = rodar({ main: '', depois: `${nome} = ${aspas}${valor}${aspas}\n` });
        assert.ok(r.barrou, `${nome} ${aspas}${valor}`);
      }
    }
  }
  assert.ok(rodar({ main: '', depois: `${SENHA}: 'curta'\n` }).passou);
});

test('arquivo renomeado e alterado e lido; so renomear nome longo passa', () => {
  const corpo = `${NOMES}\n${'linha de enchimento\n'.repeat(40)}`;
  const novo = 'supabase/functions/exemplar/outro-nome.ts';
  const mover = (extra) => ({ git, gravar }) => {
    git('mv', ARQUIVO, novo);
    if (extra) gravar(novo, `${corpo}${extra}\n`);
  };
  assert.ok(rodar({ main: corpo, mexer: mover() }).passou);
  assert.ok(rodar({ main: corpo, mexer: mover(comSenha('Abcdefgh-ijk')) }).barrou);
  assert.ok(rodar({ main: corpo, mexer: mover(COM_NUMERO) }).barrou);
});

test('linha de exemplo ou de variavel de ambiente nao esconde a vizinha', () => {
  const vizinhas = [comSenha('example-value'), comSenha('placeholder-1'), `${comSenha('Abcdefgh-0')} // VITE_ALGO`];
  for (const vizinha of vizinhas) {
    assert.ok(rodar({ main: '', depois: `${vizinha}\n` }).passou, `sozinha: ${vizinha}`);
    const r = rodar({ main: '', depois: `${vizinha}\n${comSenha('Abcdefgh-ijk')}\n` });
    assert.ok(r.barrou, vizinha);
    assert.ok(!r.saida.includes(vizinha), 'o aviso nao repete a linha liberada');
  }
});

test('nome de arquivo com espaco, acento ou quebra de linha e lido', () => {
  for (const arquivo of ['docs/nota com espaco.md', 'docs/anota\u00e7\u00e3o.md', 'docs/a\nb.md', 'docs/[x]*.md']) {
    assert.ok(rodar({ main: '', depois: `${comSenha('Abcdefgh-ijk')}\n`, arquivo }).barrou, arquivo);
    assert.ok(rodar({ main: '', depois: 'texto comum\n', arquivo }).passou, arquivo);
  }
});

test('vale o que vai no commit, nao o que esta no disco', () => {
  const chave = `${comSenha('Abcdefgh-ijk')}\n`;
  assert.ok(rodar({ main: '', depois: chave, mexer: ({ disco }) => disco(ARQUIVO, 'limpo\n') }).barrou);
  assert.ok(rodar({ main: '', depois: 'limpo\n', mexer: ({ disco }) => disco(ARQUIVO, chave) }).passou);
});

test('commit sem arquivo para ler passa', () => {
  assert.ok(rodar({ main: 'x\n', mexer: ({ git }) => git('rm', '-q', ARQUIVO) }).passou);
});
