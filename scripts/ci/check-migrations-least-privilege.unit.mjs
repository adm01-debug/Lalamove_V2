import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  auditar,
  funcoesSecurityDefiner,
  revogaAnonEPublic,
} from './check-migrations-least-privilege.mjs';

const DEFINER_COM_REVOKE = `
create or replace function public.lgpd_esquecer_telefone(p_phone text)
returns jsonb language plpgsql security definer set search_path = public
as $$ begin return '{}'::jsonb; end $$;
revoke all on function public.lgpd_esquecer_telefone(text) from public, anon, authenticated;
grant execute on function public.lgpd_esquecer_telefone(text) to service_role;
`;

const DEFINER_SO_PUBLIC = `
create or replace function public.listar_operadores_mensagem(p_ids uuid[])
returns table (id uuid) language plpgsql security definer set search_path = public
as $$ begin return; end $$;
revoke all on function public.listar_operadores_mensagem(uuid[]) from public;
grant execute on function public.listar_operadores_mensagem(uuid[]) to authenticated;
`;

const TRIGGER_DEFINER = `
create or replace function public.enfileirar_atividade_bitrix24()
returns trigger language plpgsql security definer set search_path = public
as $$ begin return new; end $$;
`;

test('reconhece SECURITY DEFINER e ignora trigger function', () => {
  assert.deepEqual(funcoesSecurityDefiner(DEFINER_COM_REVOKE), ['lgpd_esquecer_telefone']);
  assert.deepEqual(funcoesSecurityDefiner(TRIGGER_DEFINER), []);
});

test('exige revoke de anon E de PUBLIC para a mesma funcao', () => {
  assert.equal(revogaAnonEPublic(DEFINER_COM_REVOKE, 'lgpd_esquecer_telefone'), true);
  assert.equal(revogaAnonEPublic(DEFINER_SO_PUBLIC, 'listar_operadores_mensagem'), false);
});

// Forma que o repo usa em varias migrations novas: `REVOKE ALL ON FUNCTION`.
// O guard so aceitava `revoke <nome>(` e reprovava esta, mesmo com a revogacao
// correta (foi o vermelho de 20261229000000_alerta_canal_zapp_substitui_bitrix).
const DEFINER_REVOKE_ALL = `
create or replace function public.get_pending_escalations()
returns table (alert_id uuid) language sql stable security definer
set search_path to 'public'
as $$ select null::uuid $$;
revoke all on function public.get_pending_escalations() from public, anon, authenticated;
grant execute on function public.get_pending_escalations() to service_role;
`;

test('aceita revoke na forma REVOKE ALL ON FUNCTION', () => {
  assert.equal(revogaAnonEPublic(DEFINER_REVOKE_ALL, 'get_pending_escalations'), true);
  assert.deepEqual(
    auditar([{ caminho: 'supabase/migrations/20261229000000_zapp.sql', sql: DEFINER_REVOKE_ALL }], []),
    [],
  );
});

test('forma com ALL mas sem anon continua reprovada', () => {
  const soPublic = DEFINER_REVOKE_ALL.replace(
    'from public, anon, authenticated',
    'from public',
  );
  assert.equal(revogaAnonEPublic(soPublic, 'get_pending_escalations'), false);
});

test('revoke de outra funcao nao cobre a funcao nova', () => {
  const sql = `
create function public.nova() returns void language sql security definer as $$ select $$;
revoke all on function public.outra() from public, anon;
`;
  assert.deepEqual(auditar([{ caminho: 'supabase/migrations/20261230000000_nova.sql', sql }]), [
    { caminho: 'supabase/migrations/20261230000000_nova.sql', funcao: 'nova' },
  ]);
});

test('cobranca so vale fora da baseline', () => {
  const arquivos = [{ caminho: 'supabase/migrations/20261230000000_nova.sql', sql: DEFINER_SO_PUBLIC }];
  assert.equal(auditar(arquivos, []).length, 1);
  assert.deepEqual(auditar(arquivos, ['20261230000000_nova.sql']), []);
});

test('definer com revoke correto passa', () => {
  const arquivos = [{ caminho: 'supabase/migrations/20261230000001_ok.sql', sql: DEFINER_COM_REVOKE }];
  assert.deepEqual(auditar(arquivos, []), []);
});

test('trigger function nova nao e cobrada', () => {
  const arquivos = [{ caminho: 'supabase/migrations/20261230000002_trg.sql', sql: TRIGGER_DEFINER }];
  assert.deepEqual(auditar(arquivos, []), []);
});