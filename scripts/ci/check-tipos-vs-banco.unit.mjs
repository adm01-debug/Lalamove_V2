import test from 'node:test';
import assert from 'node:assert/strict';

import { aplicarBaseline, carregarBaseline, comparar, parseColunasDoTipo, relatar } from './check-tipos-vs-banco.mjs';

const BLOCO = (nome, colunas) => `export type x_t = {
  ${nome}: {
        Row: {
${colunas.map((c) => `          ${c}: string`).join('\n')}
        }
        Relationships: []
  },
};
`;

const banco = (relacao, colunas, tipo = 'tabela') => ({ relacao, tipo, colunas: new Set(colunas) });
const tipos = (tabelas = {}, views = {}) => ({
  tabelas: new Map(Object.entries(tabelas).map(([k, v]) => [k, { arquivo: 'x.tables.ts', colunas: new Set(v) }])),
  views: new Map(Object.entries(views).map(([k, v]) => [k, { arquivo: 'views.tables.ts', colunas: new Set(v) }])),
});

test('T1: le tabela e colunas do bloco Row, ignorando Insert e Update', () => {
  const achado = parseColunasDoTipo(BLOCO('ext_empresas', ['id', 'nome', 'cnpj']));
  assert.equal(achado.length, 1);
  assert.equal(achado[0].relacao, 'ext_empresas');
  assert.deepEqual([...achado[0].colunas].sort(), ['cnpj', 'id', 'nome']);
});

test('T2: relacao do banco sem tipo nenhum e problema', () => {
  const { problemas } = comparar([banco('ext_empresas', ['id', 'nome'])], tipos());
  assert.equal(problemas.length, 1);
  assert.equal(problemas[0].tipo, 'relacao-sem-tipo');
  assert.equal(problemas[0].relacao, 'ext_empresas');
});

test('T3: coluna nova no banco e problema; coluna do tipo que o banco nao tem tambem', () => {
  const { problemas } = comparar(
    [banco('t', ['id', 'nome', 'criado_em'])],
    tipos({ t: ['id', 'nome', 'apagada'] }),
  );
  const tiposDeProblema = problemas.map((p) => p.tipo).sort();
  assert.deepEqual(tiposDeProblema, ['coluna-fantasma', 'coluna-sem-tipo']);
  assert.match(problemas.find((p) => p.tipo === 'coluna-sem-tipo').detalhe, /criado_em/);
  assert.match(problemas.find((p) => p.tipo === 'coluna-fantasma').detalhe, /apagada/);
});

test('T4: view conta como tipo valido', () => {
  const { problemas } = comparar([banco('vw_colaboradores', ['id'])], tipos({}, { vw_colaboradores: ['id'] }));
  assert.deepEqual(problemas, []);
});

test('T5: particao historica ausente vira aviso, nao falha', () => {
  const { problemas, avisos } = comparar([], tipos({ tracking_events_y2026m05: ['id'] }));
  assert.deepEqual(problemas, []);
  assert.equal(avisos.length, 1);
  assert.equal(avisos[0].tipo, 'particao-historica');
});

test('T6: relacao fantasma que nao e particao continua sendo problema', () => {
  const { problemas } = comparar([], tipos({ lalamove_uapi_write_queue: ['id'] }));
  assert.equal(problemas.length, 1);
  assert.equal(problemas[0].tipo, 'relacao-fantasma');
});

test('T7: baseline aceita a divergencia conhecida e tira do gate', () => {
  const entrada = comparar([], tipos({ lalamove_uapi_write_queue: ['id'] }));
  const r = aplicarBaseline(entrada, new Map([['relacao-fantasma|lalamove_uapi_write_queue', 'migration pendente']]));
  assert.deepEqual(r.problemas, []);
  assert.equal(r.aceitos.length, 1);
  assert.equal(r.aceitos[0].motivo, 'migration pendente');
  assert.deepEqual(r.obsoletos, []);
});

test('T8: divergencia nova continua barrada mesmo com baseline carregada', () => {
  const entrada = comparar(
    [banco('lalamove_uapi_write_queue', ['id'])],
    tipos({ lalamove_uapi_write_queue: ['id'], ext_nova: ['id'] }),
  );
  const r = aplicarBaseline(entrada, new Map([['relacao-fantasma|lalamove_uapi_write_queue', 'x']]));
  assert.deepEqual(r.problemas.map((p) => p.relacao), ['ext_nova']);
});

test('T9: baseline obsoleta e reportada e derruba o check', () => {
  const r = aplicarBaseline({ problemas: [], avisos: [] }, new Map([['relacao-fantasma|ja_resolvida', 'antiga']]));
  assert.deepEqual(r.obsoletos, ['relacao-fantasma|ja_resolvida']);
  assert.equal(relatar(r, { log() {}, error() {} }), 1);
});

test('T10: baseline real do repo e lida e tem motivo em cada entrada', () => {
  const baseline = carregarBaseline();
<<<<<<< HEAD
=======
  assert.ok(baseline.size >= 1);
>>>>>>> origin/claude/fix-lote-edge-front-261217-2145
  for (const [, motivo] of baseline) assert.ok(motivo.length > 20, 'cada entrada precisa de motivo escrito');
});
