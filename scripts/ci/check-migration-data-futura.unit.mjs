import { test } from 'node:test';
import assert from 'node:assert/strict';
import { auditar, dataDoNome, limiteAceito } from './check-migration-data-futura.mjs';

test('extrai a data do carimbo de 14 digitos', () => {
  assert.equal(dataDoNome('20270110003000_mfa_em_permissions.sql'), '2027-01-10');
  assert.equal(dataDoNome('20261231140000_x.sql'), '2026-12-31');
  assert.equal(dataDoNome('uuid_29d8addb.sql'), null);
});

test('folga de 1 dia cobre commit no fim do dia em UTC-3', () => {
  assert.equal(limiteAceito('2026-12-18'), '2026-12-19');
  assert.equal(limiteAceito('2026-12-31'), '2027-01-01');
  assert.equal(limiteAceito('2028-02-28'), '2028-02-29');
});

test('migration nova carimbada no futuro e barrada', () => {
  const arquivos = ['20261218090000_ok.sql', '20270301090000_futura.sql', '20261219090000_amanha.sql'];
  const v = auditar(arquivos, '2026-12-18', []);
  assert.deepEqual(v.map((x) => x.nome), ['20270301090000_futura.sql']);
});

test('migration congelada na baseline nao e cobrada', () => {
  const arquivos = ['20270109120000_fila_aprovacao.sql'];
  assert.equal(auditar(arquivos, '2026-12-18', arquivos).length, 0);
});

test('nome fora do padrao e barrado', () => {
  const v = auditar(['minha_migration.sql'], '2026-12-18', []);
  assert.equal(v.length, 1);
  assert.match(v[0].motivo, /padrao/);
});
