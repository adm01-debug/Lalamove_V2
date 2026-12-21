/**
 * Helpers puros dos cenarios de carga (item 706 / AT-28).
 * Sem import de k6: o k6 carrega este modulo e o node --test valida a logica.
 */

export const PERFIS = {
  fumaca: {
    descricao: '1 VU por 15s: prova que o cenario sobe e responde 200.',
    stages: [{ duration: '10s', target: 1 }, { duration: '5s', target: 0 }],
    thresholds: {
      http_req_failed: ['rate<0.01'],
      http_req_duration: ['p(95)<3000'],
    },
  },
  pico: {
    descricao: 'Rampa ate 20 VUs, 3 min de pico, descida: mede o comportamento sob pico.',
    stages: [
      { duration: '30s', target: 5 },
      { duration: '1m', target: 20 },
      { duration: '3m', target: 20 },
      { duration: '30s', target: 0 },
    ],
    thresholds: {
      http_req_failed: ['rate<0.02'],
      http_req_duration: ['p(95)<2500', 'p(99)<6000'],
    },
  },
  carga: {
    descricao: '10 VUs por 5 min: carga sustentada para achar degradacao/ memory leak.',
    stages: [
      { duration: '30s', target: 10 },
      { duration: '5m', target: 10 },
      { duration: '30s', target: 0 },
    ],
    thresholds: {
      http_req_failed: ['rate<0.01'],
      http_req_duration: ['p(95)<2000', 'p(99)<5000'],
    },
  },
};

export function perfilDe(env) {
  const nome = (env.PERFIL || 'fumaca').toLowerCase();
  const perfil = PERFIS[nome];
  if (!perfil) throw new Error(`PERFIL invalido: "${nome}". Use fumaca, pico ou carga.`);
  return { nome, ...perfil };
}

/**
 * Configuracao obrigatoria por env. Nunca ha URL padrao: o cenario so roda
 * apontado explicitamente para um ambiente descartavel (staging/preview).
 */
export function lerAmbiente(env) {
  const baseUrl = (env.BASE_URL || '').replace(/\/+$/, '');
  const anonKey = env.SUPABASE_ANON_KEY || '';
  const jwt = env.TEST_JWT || '';
  const faltando = [];
  if (!baseUrl) faltando.push('BASE_URL');
  if (!anonKey) faltando.push('SUPABASE_ANON_KEY');
  if (!jwt) faltando.push('TEST_JWT');
  if (faltando.length) throw new Error(`Variaveis obrigatorias ausentes: ${faltando.join(', ')}`);
  if (env.CONFIRMO_DESCARTIVEL !== '1') {
    throw new Error('Defina CONFIRMO_DESCARTIVEL=1 para confirmar que BASE_URL e um ambiente descartavel (nao producao).');
  }
  return { baseUrl, anonKey, jwt };
}

export function headersPadrao({ anonKey, jwt }) {
  return {
    'Content-Type': 'application/json',
    apikey: anonKey,
    Authorization: `Bearer ${jwt}`,
  };
}

export function urlDaEdge(baseUrl, edge) {
  return `${baseUrl}/functions/v1/${edge}`;
}

export function corpoGatewayLalamove(action = 'cities') {
  return JSON.stringify({ action, target: 'unified' });
}

export function corpoGeo(action = 'geocode') {
  if (action === 'geocode') {
    return JSON.stringify({
      action: 'geocode',
      address: 'Av. Paulista, 1000, Bela Vista, Sao Paulo, SP',
      country: 'BR',
      language: 'pt',
      limit: 1,
      persist: false,
    });
  }
  if (action === 'provider-status') return JSON.stringify({ action: 'provider-status' });
  throw new Error(`Corpo nao suportado para a acao "${action}" neste cenario.`);
}

/** Status esperado de sucesso; 429 e contado a parte como cota, nao como bug do gateway. */
export function respostaOk(status) {
  return status === 200;
}

export function respostaCotaEsgotada(status) {
  return status === 429;
}
