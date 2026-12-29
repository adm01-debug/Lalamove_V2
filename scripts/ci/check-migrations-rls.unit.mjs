import { test } from 'node:test';
import assert from 'node:assert/strict';
import { auditar, lerBaseline, lerMigrations, violacoesDoSql } from './check-migrations-rls.mjs';

const RLS = 'ALTER TABLE public.x ENABLE ROW LEVEL SECURITY;';

test('tabela sem RLS e barrada; com RLS no mesmo arquivo passa', () => {
  const cria = 'CREATE TABLE IF NOT EXISTS public.x (id int);';
  assert.deepEqual(violacoesDoSql(cria), ['tabela x sem ENABLE ROW LEVEL SECURITY']);
  assert.deepEqual(violacoesDoSql(`${cria}\n${RLS}`), []);
  assert.deepEqual(violacoesDoSql('create table "x" (id int);\nalter table only X enable row level security;'), []);
});

test('RLS de outra tabela, de outro schema ou comentado nao conta', () => {
  for (const alter of [
    'ALTER TABLE public.x_log ENABLE ROW LEVEL SECURITY;',
    'ALTER TABLE private.x ENABLE ROW LEVEL SECURITY;',
    `-- ${RLS}`,
    `/* ${RLS} */`,
    'ALTER TABLE public.x FORCE ROW LEVEL SECURITY;',
  ]) {
    assert.equal(violacoesDoSql(`CREATE TABLE public.x (id int);\n${alter}`).length, 1, alter);
  }
});

test('particao precisa do proprio RLS; TEMP e comentario ficam de fora', () => {
  const particao = `CREATE TABLE public.x_2026 PARTITION OF public.x DEFAULT;\n${RLS}`;
  assert.deepEqual(violacoesDoSql(particao), ['tabela x_2026 sem ENABLE ROW LEVEL SECURITY']);
  assert.deepEqual(violacoesDoSql('CREATE TEMP TABLE _antes ON COMMIT DROP AS SELECT 1;'), []);
  assert.deepEqual(violacoesDoSql("-- CREATE TABLE public.x (id int);\nSELECT '--';"), []);
});

test('tabela criada em SQL dinamico exige RLS dinamico', () => {
  const cria = "EXECUTE format('CREATE TABLE %s PARTITION OF public.x DEFAULT', v);";
  assert.equal(violacoesDoSql(cria).length, 1);
  assert.equal(violacoesDoSql("EXECUTE 'CREATE TABLE ' || v || ' (id int)';").length, 1);
  assert.deepEqual(violacoesDoSql(`${cria}\nEXECUTE format('ALTER TABLE %s ENABLE ROW LEVEL SECURITY', v);`), []);
});

test('policy aberta e barrada com e sem clausula TO', () => {
  assert.deepEqual(violacoesDoSql('CREATE POLICY "ve tudo" ON public.x FOR SELECT USING (true);'), [
    'policy ve tudo em x com USING (true)',
  ]);
  assert.deepEqual(violacoesDoSql('CREATE POLICY p ON x FOR INSERT TO authenticated, anon WITH CHECK ( ( TRUE ) );'), [
    'policy p em x com WITH CHECK (true)',
  ]);
  assert.equal(violacoesDoSql('CREATE POLICY p ON x TO service_role, anon USING (true);').length, 1);
  assert.equal(violacoesDoSql('ALTER POLICY p ON x USING (true);').length, 1);
  assert.equal(violacoesDoSql("EXECUTE format('CREATE POLICY %I ON public.%I USING (true)', a, b);").length, 1);
});

test('policy restrita a service_role ou com condicao de verdade passa', () => {
  for (const sql of [
    'CREATE POLICY p ON x FOR ALL TO service_role USING (true) WITH CHECK (true);',
    'CREATE POLICY p ON x TO "service_role"\n  USING (true);',
    'CREATE POLICY p ON x FOR SELECT TO authenticated USING (public.is_admin(auth.uid(), true));',
    "CREATE POLICY p ON x USING (auth.role() = 'service_role');",
    'CREATE POLICY p ON x USING (dono = auth.uid());\nSELECT 1 FROM y JOIN z USING (true);',
  ]) {
    assert.deepEqual(violacoesDoSql(sql), [], sql);
  }
});

test('a baseline congela so a violacao listada, nao o arquivo inteiro', () => {
  const arquivos = [{ caminho: '/m/1_a.sql', sql: 'CREATE TABLE a (i int);\nCREATE TABLE b (i int);' }];
  assert.deepEqual(auditar(arquivos, ['1_a.sql: tabela a sem ENABLE ROW LEVEL SECURITY']), [
    '1_a.sql: tabela b sem ENABLE ROW LEVEL SECURITY',
  ]);
});

test('migrations reais: nenhuma violacao fora da baseline', () => {
  assert.deepEqual(auditar(lerMigrations(), lerBaseline()), []);
});

test('migrations reais: o detector ainda enxerga toda a divida congelada', () => {
  const atuais = new Set(auditar(lerMigrations()));
  assert.deepEqual(lerBaseline().filter((v) => !atuais.has(v)), []);
});
