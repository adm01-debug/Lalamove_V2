import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  auditar,
  comandosDestrutivos,
  lerBaseline,
  lerMigrations,
  temReversao,
} from './check-migration-reversao.mjs';

test('reconhece cada comando destrutivo', () => {
  const casos = {
    'DROP TABLE IF EXISTS public.x CASCADE;': 'DROP TABLE',
    'ALTER TABLE public.x DROP COLUMN IF EXISTS a;': 'DROP COLUMN',
    'alter table public.x drop if exists a;': 'DROP COLUMN',
    'DROP FUNCTION public.f(uuid);': 'DROP FUNCTION',
    'DROP POLICY IF EXISTS "p" ON public.x;': 'DROP POLICY',
    'ALTER TABLE public.x\n  ALTER COLUMN status TYPE text USING status::text;': 'ALTER ... TYPE',
    'ALTER TABLE public.x ALTER "a" SET DATA TYPE bigint;': 'ALTER ... TYPE',
    'ALTER TYPE public.papel RENAME VALUE \'a\' TO \'b\';': 'ALTER ... TYPE',
    'DELETE FROM public.x WHERE id IS NULL;': 'DELETE',
    'TRUNCATE public.x;': 'TRUNCATE',
  };
  for (const [sql, comando] of Object.entries(casos)) {
    assert.deepEqual(comandosDestrutivos(sql), [comando], sql);
  }
});

test('nao confunde privilegio, trigger, FK nem DDL aditivo com destruicao', () => {
  const sql = `
    REVOKE UPDATE, DELETE, TRUNCATE ON public.audit_log FROM authenticated;
    CREATE TRIGGER t BEFORE DELETE OR TRUNCATE ON public.x EXECUTE FUNCTION public.f();
    CREATE POLICY p ON public.x FOR DELETE TO authenticated USING (false);
    ALTER TABLE public.x ADD CONSTRAINT fk FOREIGN KEY (a) REFERENCES public.y ON DELETE CASCADE;
    ALTER TABLE public.x DROP CONSTRAINT IF EXISTS fk, ALTER COLUMN a DROP NOT NULL;
    ALTER TABLE public.x ALTER COLUMN a DROP DEFAULT;
    ALTER TYPE public.papel ADD VALUE IF NOT EXISTS 'viewer';
    DROP TRIGGER IF EXISTS t ON public.x;
  `;
  assert.deepEqual(comandosDestrutivos(sql), []);
});

test('comentario e corpo de funcao nao executam no apply', () => {
  const sql = `
    -- DROP TABLE public.x;
    /* DELETE FROM public.x; */
    CREATE OR REPLACE FUNCTION public.limpar() RETURNS void LANGUAGE plpgsql
    AS $function$ BEGIN DELETE FROM public.x; END $function$;
    COMMENT ON TABLE public.x IS 'texto com -- tracos';
  `;
  assert.deepEqual(comandosDestrutivos(sql), []);
});

test('bloco DO, SQL em string e comando depois de string com -- contam', () => {
  assert.deepEqual(comandosDestrutivos('DO $$ BEGIN DELETE FROM public.x; END $$;'), ['DELETE']);
  assert.deepEqual(comandosDestrutivos("DO $$ BEGIN EXECUTE 'DROP POLICY p ON public.x'; END $$;"), [
    'DROP POLICY',
  ]);
  assert.deepEqual(comandosDestrutivos('DO $$ BEGIN\n  TRUNCATE public.x;\nEND $$;'), ['TRUNCATE']);
  assert.deepEqual(comandosDestrutivos("SELECT '--'; DROP TABLE public.x;"), ['DROP TABLE']);
});

test('aceita bloco de reversao e justificativa', () => {
  assert.ok(temReversao('-- Reversao:\n--   CREATE POLICY p ON public.x FOR SELECT USING (true);\n'));
  assert.ok(temReversao('-- Rollback (restaura a anterior): reexecutar 20261213090000_x.sql\n'));
  assert.ok(temReversao('-- REVERTER (passo de volta): select cron.unschedule(\'x\');\n'));
  assert.ok(temReversao('-- Reversão: recriar a coluna com o tipo antigo\n'));
  assert.ok(temReversao('-- Sem reversao: linhas duplicadas, apagadas de proposito\n'));
});

test('recusa cabecalho vazio, texto solto e marcador dentro de codigo', () => {
  assert.ok(!temReversao('-- Reversao:\n\n-- outro assunto, depois da linha em branco\n'));
  assert.ok(!temReversao('-- Reversao:\n-- ==========\nDROP TABLE public.x;'));
  assert.ok(!temReversao('-- Sem reversao: TODO\n'));
  assert.ok(!temReversao('-- a reversao: fica para depois, sem pressa\n'));
  assert.ok(!temReversao("SELECT '\n-- Reversao: dentro de uma string qualquer\n';"));
});

test('ratchet: cobra arquivo novo e exige tirar da baseline o que nao viola mais', () => {
  const migrations = [
    { nome: 'antiga.sql', sql: 'DROP TABLE public.a;' },
    { nome: 'nova.sql', sql: 'DROP TABLE public.b;' },
    { nome: 'ok.sql', sql: '-- Sem reversao: tabela temporaria de carga\nDROP TABLE public.c;' },
  ];
  const r = auditar(migrations, ['antiga.sql', 'ok.sql']);
  assert.deepEqual(r.violacoes, [{ nome: 'nova.sql', comandos: ['DROP TABLE'] }]);
  assert.deepEqual(r.sobras, ['ok.sql']);
});

test('repositorio: nenhuma migration destrutiva sem reversao fora da baseline', () => {
  const r = auditar(lerMigrations(), lerBaseline());
  assert.deepEqual(
    r,
    { violacoes: [], sobras: [] },
    'rode node scripts/ci/check-migration-reversao.mjs para ver o que fazer',
  );
});
