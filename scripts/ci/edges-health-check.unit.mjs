// node --test scripts/ci/edges-health-check.unit.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { classificar, conferir } from './edges-health-check.mjs';

const opcoes = (respostas, chamadas = []) => ({
  url: 'https://x.supabase.co',
  chave: 'k',
  esperaMs: 0,
  log: () => {},
  buscar: async (url, init) => {
    chamadas.push([url, init.method]);
    const fila = respostas[url.split('/').pop()];
    const status = fila.length > 1 ? fila.shift() : fila[0];
    if (status === 'rede') throw new Error('rede');
    return { status };
  },
});

test('classifica: no ar x fora do ar', () => {
  for (const codigo of [200, 204, 401, 403, 405]) assert.ok(classificar(codigo), String(codigo));
  for (const codigo of [0, 404, 500, 503]) assert.equal(classificar(codigo), null, String(codigo));
});

test('devolve so as que falharam, com preflight OPTIONS', async () => {
  const chamadas = [];
  const falharam = await conferir(['ok', 'boot', 'sumiu', 'rede'], opcoes(
    { ok: [204], boot: [503], sumiu: [404], rede: ['rede'] },
    chamadas,
  ));
  assert.deepEqual(falharam, ['boot', 'sumiu', 'rede']);
  assert.ok(chamadas.every(([, metodo]) => metodo === 'OPTIONS'));
  assert.equal(chamadas.filter(([url]) => url.endsWith('/boot')).length, 3);
});

test('cold start: passa se responder dentro das tentativas', async () => {
  assert.deepEqual(await conferir(['lenta'], opcoes({ lenta: [503, 'rede', 200] })), []);
});

test('sonda em paralelo: edge pendurada nao atrasa as outras', async () => {
  let emVoo = 0;
  let pico = 0;
  const buscar = async () => {
    pico = Math.max(pico, ++emVoo);
    await new Promise((r) => setTimeout(r, 5));
    emVoo -= 1;
    return { status: 204 };
  };
  await conferir(['a', 'b', 'c'], { ...opcoes({}), buscar });
  assert.equal(pico, 3);
});
