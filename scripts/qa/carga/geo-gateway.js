/**
 * Item 706 (AT-28): cenario de carga do geo-gateway.
 *
 * Uso (ambiente descartavel):
 *   k6 run scripts/qa/carga/geo-gateway.js \
 *     -e BASE_URL=https://<ref-descartavel>.supabase.co \
 *     -e SUPABASE_ANON_KEY=... -e TEST_JWT=... -e CONFIRMO_DESCARTIVEL=1 \
 *     -e PERFIL=carga
 *
 * Acao padrao `geocode` com `persist:false` (nao grava coordenada). Consome
 * orcamento do provedor de mapa: use apenas projeto descartavel/staging.
 */
import http from 'k6/http';
import { check, sleep } from 'k6';
import { Counter } from 'k6/metrics';
import {
  corpoGeo,
  headersPadrao,
  lerAmbiente,
  perfilDe,
  respostaCotaEsgotada,
  respostaOk,
  urlDaEdge,
} from './comum.js';

const env = lerAmbiente(__ENV);
const perfil = perfilDe(__ENV);
const headers = headersPadrao(env);
const url = urlDaEdge(env.baseUrl, 'geo-gateway');
const corpo = corpoGeo(__ENV.ACAO || 'geocode');
const cotaEsgotada = new Counter('cota_esgotada_429');

export const options = {
  scenarios: {
    geo_gateway: {
      executor: 'ramping-vus',
      stages: perfil.stages,
      gracefulRampDown: '10s',
    },
  },
  thresholds: perfil.thresholds,
  summaryTrendStats: ['avg', 'min', 'med', 'p(90)', 'p(95)', 'p(99)', 'max'],
};

export default function () {
  const res = http.post(url, corpo, { headers, tags: { edge: 'geo-gateway' } });
  if (respostaCotaEsgotada(res.status)) cotaEsgotada.add(1);
  check(res, {
    'resposta 200 (ou 401/403 de auth, nunca 5xx)': (r) => respostaOk(r.status) || r.status === 401 || r.status === 403,
    'sem 500': (r) => r.status < 500,
  });
  sleep(1);
}
