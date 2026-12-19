/**
 * Item 706 (AT-28): cenario de carga do lalamove-gateway.
 *
 * Uso (ambiente descartavel):
 *   k6 run scripts/qa/carga/lalamove-gateway.js \
 *     -e BASE_URL=https://<ref-descartavel>.supabase.co \
 *     -e SUPABASE_ANON_KEY=... -e TEST_JWT=... -e CONFIRMO_DESCARTIVEL=1 \
 *     -e PERFIL=pico -e ACAO=cities
 *
 * A acao padrao (`cities`) e somente leitura. Ela consome cota da Lalamove:
 * rode apenas em projeto descartavel/staging, nunca em producao.
 */
import http from 'k6/http';
import { check, sleep } from 'k6';
import { Counter } from 'k6/metrics';
import {
  corpoGatewayLalamove,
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
const url = urlDaEdge(env.baseUrl, 'lalamove-gateway');
const corpo = corpoGatewayLalamove(__ENV.ACAO || 'cities');
const cotaEsgotada = new Counter('cota_esgotada_429');

export const options = {
  scenarios: {
    lalamove_gateway: {
      executor: 'ramping-vus',
      stages: perfil.stages,
      gracefulRampDown: '10s',
    },
  },
  thresholds: perfil.thresholds,
  summaryTrendStats: ['avg', 'min', 'med', 'p(90)', 'p(95)', 'p(99)', 'max'],
};

export default function () {
  const res = http.post(url, corpo, { headers, tags: { edge: 'lalamove-gateway' } });
  if (respostaCotaEsgotada(res.status)) cotaEsgotada.add(1);
  check(res, {
    'resposta 200 (ou 401/403 de auth, nunca 5xx)': (r) => respostaOk(r.status) || r.status === 401 || r.status === 403,
    'sem 500': (r) => r.status < 500,
  });
  sleep(1);
}
