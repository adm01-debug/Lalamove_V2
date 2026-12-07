import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import { PLACEHOLDERS, renderServiceWorker, writeServiceWorker } from './build-service-worker.mjs';

const FONTE = [
  'const BUILD_ID = \'__BUILD_ID__\';',
  'const EXATOS = __PREVIEW_HOSTS_EXATOS__;',
  'const SUFIXOS = __PREVIEW_HOSTS_SUFIXOS__;',
  'const PREFIXOS = __PREVIEW_HOSTS_PREFIXOS__;',
].join('\n');

const VALORES = {
  buildId: 'abc1234',
  hostsExatos: ['lovableproject.com'],
  hostsSufixos: ['.lovableproject.com'],
  hostsPrefixos: ['preview--'],
};

test('troca o build id e as listas de hosts', () => {
  const saida = renderServiceWorker(FONTE, VALORES);
  assert.ok(saida.includes('abc1234'), saida);
  assert.ok(saida.includes('lovableproject.com'), saida);
  for (const placeholder of PLACEHOLDERS) {
    assert.equal(saida.includes(placeholder), false, 'placeholder nao substituido: ' + placeholder);
  }
});

test('builds diferentes geram sw.js diferentes, senao o navegador nunca atualiza', () => {
  const a = renderServiceWorker(FONTE, { ...VALORES, buildId: 'abc1234' });
  const b = renderServiceWorker(FONTE, { ...VALORES, buildId: 'def5678' });
  assert.notEqual(a, b);
});

test('build id com dois pontos nao quebra o cache name', () => {
  const saida = renderServiceWorker(FONTE, { ...VALORES, buildId: '2026-12-09T01:20:00.000Z' });
  assert.ok(saida.includes('2026-12-09T01-20-00.000Z'), saida);
});

test('falha se o sw.js perdeu um placeholder', () => {
  assert.throws(
    () => renderServiceWorker('const BUILD_ID = \'__BUILD_ID__\';', VALORES),
    /placeholder __PREVIEW_HOSTS_EXATOS__ ausente/,
  );
});

test('falha com build id vazio', () => {
  assert.throws(() => renderServiceWorker(FONTE, { ...VALORES, buildId: '' }), /buildId vazio/);
});

test('writeServiceWorker grava o sw.js renderizado no dist', () => {
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'sw-build-'));
  fs.mkdirSync(path.join(raiz, 'public'), { recursive: true });
  fs.mkdirSync(path.join(raiz, 'dist'), { recursive: true });
  fs.writeFileSync(path.join(raiz, 'public', 'sw.js'), FONTE);
  fs.writeFileSync(path.join(raiz, 'dist', 'sw.js'), 'copia crua do public');

  writeServiceWorker({ raiz, valores: VALORES });

  const publicado = fs.readFileSync(path.join(raiz, 'dist', 'sw.js'), 'utf8');
  assert.ok(publicado.includes('abc1234'), publicado);
  assert.equal(publicado.includes('copia crua do public'), false);
  fs.rmSync(raiz, { recursive: true, force: true });
});
