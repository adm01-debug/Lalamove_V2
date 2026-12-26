#!/usr/bin/env node
/**
 * Preflight OPTIONS em cada edge publicada. OPTIONS responde antes do corpo: nao
 * chama provedor pago nem grava nada, mas pega function que nao sobe ou sumiu.
 *
 * Uso: SUPABASE_URL=... EDGE_KEY=... [JA_FALHAVAM="a b"] node scripts/ci/edges-health-check.mjs <edge>...
 * stdout: so as que nao responderam e nao estao em JA_FALHAVAM (as que ja falhavam antes
 * do deploy viram aviso). Log vai para o stderr.
 * Saida: 0 = stdout vazio, 1 = alguma nova falha, 2 = falta variavel de ambiente.
 */
const NO_AR = {
  200: 'no ar',
  204: 'no ar',
  // verify_jwt barrou antes do handler
  401: 'no ar, jwt exigido',
  403: 'no ar, jwt exigido',
  // edge servidor-a-servidor que so aceita POST (ex.: eventos-inbox)
  405: 'no ar, so aceita POST',
};

export const classificar = (codigo) => NO_AR[codigo] ?? null;

export async function conferir(
  nomes,
  { url, chave, buscar = fetch, tentativas = 3, esperaMs = 5000, log = console.log },
) {
  const sondar = async (nome) => {
    let codigo = 0;
    // Repete antes de acusar: um cold start logo apos o deploy nao pode disparar a volta.
    for (let tentativa = 1; tentativa <= tentativas; tentativa += 1) {
      try {
        const resposta = await buscar(`${url}/functions/v1/${nome}`, {
          method: 'OPTIONS',
          headers: {
            apikey: chave,
            Authorization: `Bearer ${chave}`,
            Origin: 'https://lalamove.app',
            'Access-Control-Request-Method': 'POST',
          },
          signal: AbortSignal.timeout(30_000),
        });
        codigo = resposta.status;
      } catch {
        codigo = 0;
      }
      if (classificar(codigo)) break;
      if (tentativa < tentativas) await new Promise((r) => setTimeout(r, esperaMs));
    }
    return codigo;
  };

  // Em paralelo: uma a uma, o Supabase pendurado levaria quase uma hora, o job
  // estouraria o timeout e a volta atras nao rodaria.
  const codigos = await Promise.all(nomes.map(sondar));
  return nomes.filter((nome, i) => {
    const codigo = codigos[i];
    const situacao = classificar(codigo);
    log(situacao ? `OK   ${nome} (HTTP ${codigo} - ${situacao})` : `FAIL ${nome} (HTTP ${codigo || 'sem resposta'})`);
    return !situacao;
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const nomes = process.argv.slice(2);
  const { SUPABASE_URL: url, EDGE_KEY: chave, JA_FALHAVAM = '', ESPERA_MS = '5000' } = process.env;
  if (nomes.length === 0) {
    console.error('nenhuma edge afetada; nada a testar');
    process.exit(0);
  }
  if (!url || !chave) {
    console.error('::error::SUPABASE_URL e EDGE_KEY sao obrigatorias');
    process.exit(2);
  }
  const falharam = await conferir(nomes, { url, chave, esperaMs: Number(ESPERA_MS), log: console.error });
  const antigas = new Set(JA_FALHAVAM.split(' '));
  const jaFalhavam = falharam.filter((nome) => antigas.has(nome));
  const novas = falharam.filter((nome) => !antigas.has(nome));
  if (jaFalhavam.length > 0) {
    console.error(`::warning::edges que ja nao respondiam antes do deploy: ${jaFalhavam.join(' ')}`);
  }
  if (novas.length > 0) {
    console.log(novas.join(' '));
    process.exitCode = 1;
  }
}
