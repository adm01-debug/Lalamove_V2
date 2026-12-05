import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { detectar, ehArquivoVarrido, varrer } from './check-repo-secrets.mjs';

// Valor sintetico: nao e credencial real, so casa o formato `sk_prod_`.
const FALSO = 'sk_prod_' + 'A'.repeat(24);

function comArvore(criar) {
  const raiz = mkdtempSync(path.join(tmpdir(), 'repo-secrets-'));
  try {
    for (const [relativo, conteudo] of Object.entries(criar)) {
      const destino = path.join(raiz, relativo);
      mkdirSync(path.dirname(destino), { recursive: true });
      writeFileSync(destino, conteudo);
    }
    return varrer(raiz);
  } finally {
    rmSync(raiz, { recursive: true, force: true });
  }
}

test('detecta o formato em qualquer texto', () => {
  assert.equal(detectar(`chave: ${FALSO}`).length, 1);
  assert.equal(detectar('sem credencial nenhuma').length, 0);
});

// Etapa 002: `.txt` e `.toml` estavam versionados no repo e nao eram lidos —
// um segredo ali passava com a CI verde.
test('varre as extensoes que antes ficavam de fora', () => {
  for (const nome of ['nota.txt', 'credenciais.toml', 'saida.csv', 'app.properties', '.env', '.env.production', 'deploy.ps1']) {
    assert.equal(ehArquivoVarrido(nome), true, nome);
  }
  assert.equal(ehArquivoVarrido('bundle.min.js'), false);
  assert.equal(ehArquivoVarrido('mapa.js.map'), false);
});

test('acusa credencial em .txt e .toml', () => {
  const violacoes = comArvore({
    'nota.txt': `api_key = ${FALSO}\n`,
    'config/app.toml': `secret = "${FALSO}"\n`,
  });
  assert.equal(violacoes.length, 2);
  assert.ok(violacoes.some((v) => v.startsWith('nota.txt')));
  assert.ok(violacoes.some((v) => v.startsWith(path.join('config', 'app.toml'))));
});

test('aponta arquivo e linha sem revelar o valor', () => {
  const violacoes = comArvore({ 'a/b.txt': `linha 1\nlinha 2\nchave ${FALSO}\n` });
  assert.deepEqual(violacoes.map((v) => v.split(' — ')[0]), [path.join('a', 'b.txt') + ':3']);
  assert.ok(!violacoes.join(' ').includes(FALSO));
});

test('arvore limpa nao gera violacao', () => {
  assert.deepEqual(comArvore({ 'README.md': 'sem segredo', 'src/a.ts': 'export const x = 1;' }), []);
});