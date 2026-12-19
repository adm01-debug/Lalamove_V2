/**
 * Prova dos cenarios de carga (item 706 / AT-28) sem precisar do k6:
 * valida os helpers puros e a forma dos dois scripts de cenario.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import test from 'node:test';
import {
  PERFIS,
  headersPadrao,
  lerAmbiente,
  perfilDe,
  urlDaEdge,
  corpoGatewayLalamove,
  corpoGeo,
  respostaOk,
  respostaCotaEsgotada,
} from './carga/comum.js';

const DIR = resolve(import.meta.dirname, 'carga');

test('exige BASE_URL, SUPABASE_ANON_KEY, TEST_JWT e confirmacao de descartavel', () => {
  assert.throws(() => lerAmbiente({}), /BASE_URL.*SUPABASE_ANON_KEY.*TEST_JWT/);
  assert.throws(
    () => lerAmbiente({ BASE_URL: 'https://x.supabase.co', SUPABASE_ANON_KEY: 'k', TEST_JWT: 'j' }),
    /CONFIRMO_DESCARTIVEL=1/,
  );
  const amb = lerAmbiente({
    BASE_URL: 'https://x.supabase.co/',
    SUPABASE_ANON_KEY: 'k',
    TEST_JWT: 'j',
    CONFIRMO_DESCARTIVEL: '1',
  });
  assert.equal(amb.baseUrl, 'https://x.supabase.co');
});

test('perfis existem, rampa e descem para zero e tem thresholds', () => {
  for (const nome of ['fumaca', 'pico', 'carga']) {
    const p = perfilDe({ PERFIL: nome });
    assert.ok(p.stages.length >= 1, nome);
    assert.equal(p.stages.at(-1).target, 0, `${nome} precisa descarregar`);
    assert.ok(p.thresholds.http_req_failed, nome);
    assert.ok(p.thresholds.http_req_duration, nome);
  }
  assert.throws(() => perfilDe({ PERFIL: 'desconhecido' }), /PERFIL invalido/);
  assert.equal(perfilDe({}).nome, 'fumaca');
  assert.equal(perfilDe({ PERFIL: 'PICO' }).nome, 'pico');
  assert.ok(Object.keys(PERFIS).length === 3);
});

test('URL, headers e corpos falam o contrato das edges', () => {
  assert.equal(urlDaEdge('https://x.supabase.co', 'geo-gateway'), 'https://x.supabase.co/functions/v1/geo-gateway');
  const h = headersPadrao({ anonKey: 'anon', jwt: 'jwt' });
  assert.equal(h.apikey, 'anon');
  assert.equal(h.Authorization, 'Bearer jwt');
  assert.equal(h['Content-Type'], 'application/json');

  assert.deepEqual(JSON.parse(corpoGatewayLalamove()), { action: 'cities', target: 'unified' });
  const geo = JSON.parse(corpoGeo());
  assert.equal(geo.action, 'geocode');
  assert.equal(geo.persist, false);
  assert.equal(geo.country, 'BR');
  assert.deepEqual(JSON.parse(corpoGeo('provider-status')), { action: 'provider-status' });
  assert.throws(() => corpoGeo('order_create'), /nao suportado/);
});

test('classificacao de status separa 429 de sucesso', () => {
  assert.equal(respostaOk(200), true);
  assert.equal(respostaOk(429), false);
  assert.equal(respostaOk(500), false);
  assert.equal(respostaCotaEsgotada(429), true);
  assert.equal(respostaCotaEsgotada(200), false);
});

test('os dois cenarios importam comum.js, declaram thresholds e nao tem URL embutida', () => {
  for (const arquivo of ['lalamove-gateway.js', 'geo-gateway.js']) {
    const src = readFileSync(resolve(DIR, arquivo), 'utf8');
    assert.match(src, /from 'k6\/http'/, arquivo);
    assert.match(src, /from '\.\/comum\.js'/, arquivo);
    assert.match(src, /export const options/, arquivo);
    assert.match(src, /thresholds:\s*perfil\.thresholds/, arquivo);
    assert.match(src, /summaryTrendStats/, arquivo);
    assert.doesNotMatch(src, /https?:\/\/[a-z0-9-]+\.supabase\.co/i, `${arquivo} nao pode ter URL embutida`);
  }
});

test('README documenta os dois cenarios e o bloqueio de producao', () => {
  const readme = readFileSync(resolve(DIR, 'README.md'), 'utf8');
  assert.match(readme, /lalamove-gateway\.js/);
  assert.match(readme, /geo-gateway\.js/);
  assert.match(readme, /CONFIRMO_DESCARTIVEL=1/);
  assert.match(readme, /Nunca aponte para producao/i);
});
