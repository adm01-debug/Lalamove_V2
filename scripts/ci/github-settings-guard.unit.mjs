// Achado que derrubou o job "Guardas de perimetro" na PR #777: o token do run em
// pull_request nao tem escopo de administracao, entao a API OMITE
// `security_and_analysis`. `lerPerimetro` coagia a omissao para `null` e o
// `comparar` acusava "a politica mudou" — falso vermelho em toda PR. Falta de
// permissao tem que virar PONTO CEGO, nunca divergencia.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lerPerimetro, comparar } from './github-settings-guard.mjs';

const repo = { name: 'x', full_name: 'o/x', visibility: 'private', default_branch: 'main', protected: true };

function fetchFalso(corpoPorCaminho) {
  return async (url) => {
    const caminho = String(url).replace('https://api.github.com', '');
    const corpo = corpoPorCaminho[caminho];
    if (corpo === undefined) return new Response('{"message":"Not Found"}', { status: 404 });
    return new Response(JSON.stringify(corpo), { status: 200, headers: { 'content-type': 'application/json' } });
  };
}

test('security_and_analysis ausente vira ponto cego, nao divergencia', async () => {
  const { perimetro, pontosCegos } = await lerPerimetro({
    repo: 'o/x',
    token: 't',
    fetchImpl: fetchFalso({ '/repos/o/x': repo, '/repos/o/x/branches/main': { protected: true } }),
  });

  const baseline = {
    repo: { visibility: 'private', security_and_analysis: { secret_scanning: { status: 'enabled' } } },
    branch_main: { protected: true },
  };
  const r = comparar(baseline, perimetro, pontosCegos);

  assert.deepEqual(r.divergencias, [], 'falta de permissao nao pode virar divergencia');
  assert.ok(
    r.pontosCegos.some((p) => p.campo === 'repo.security_and_analysis'),
    'a omissao tem que ser registrada como ponto cego',
  );
});

test('security_and_analysis presente e diferente continua divergencia', async () => {
  const { perimetro, pontosCegos } = await lerPerimetro({
    repo: 'o/x',
    token: 't',
    fetchImpl: fetchFalso({
      '/repos/o/x': { ...repo, security_and_analysis: { secret_scanning: { status: 'disabled' } } },
      '/repos/o/x/branches/main': { protected: true },
    }),
  });

  const baseline = { repo: { security_and_analysis: { secret_scanning: { status: 'enabled' } } } };
  const r = comparar(baseline, perimetro, pontosCegos);

  assert.equal(r.divergencias.length, 1, 'politica realmente desligada tem que falhar');
  assert.equal(r.divergencias[0].campo, 'repo.security_and_analysis');
});

test('regra de protecao: acusa quando some, e desligada, troca de ramo ou perde a verificacao', async () => {
  const certa = {
    id: 7,
    name: 'trava',
    enforcement: 'active',
    conditions: { ref_name: { include: ['~DEFAULT_BRANCH'] } },
    rules: [{ type: 'required_status_checks', parameters: { required_status_checks: [{ context: 'Liberacao de banco' }] } }],
  };
  const baseline = {
    rulesets: [{ nome: 'trava', situacao: 'active', ramos: ['~DEFAULT_BRANCH'], verificacoes: ['Liberacao de banco'] }],
  };
  const ler = async (regras) => {
    const corpos = { '/repos/o/x': repo, '/repos/o/x/rulesets': regras.map(({ id, name }) => ({ id, name })) };
    for (const r of regras) corpos[`/repos/o/x/rulesets/${r.id}`] = r;
    const { perimetro, pontosCegos } = await lerPerimetro({ repo: 'o/x', token: 't', fetchImpl: fetchFalso(corpos) });
    return comparar(baseline, perimetro, pontosCegos).divergencias.map((d) => d.campo);
  };

  assert.deepEqual(await ler([certa]), []);
  assert.deepEqual(await ler([]), ['rulesets'], 'apagada');
  assert.deepEqual(await ler([{ ...certa, enforcement: 'disabled' }]), ['rulesets'], 'desligada');
  assert.deepEqual(await ler([{ ...certa, conditions: { ref_name: { include: ['refs/heads/outro'] } } }]), ['rulesets'], 'outro ramo');
  assert.deepEqual(await ler([{ ...certa, rules: [] }]), ['rulesets'], 'sem a verificacao');
  assert.deepEqual(await ler([certa, { ...certa, id: 8, name: 'nova' }]), ['rulesets'], 'regra a mais');
});
