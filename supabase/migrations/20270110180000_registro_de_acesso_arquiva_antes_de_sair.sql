-- E167: registro de acesso tambem nao se perde. Quem ja podia apagar (tela, rotina, cascata) continua
-- apagando; antes, a linha inteira e copiada para registros_arquivados (formato da 20270110170000).
-- A copia roda no mesmo comando da exclusao: se ela falhar, nada sai.
-- Gatilho por comando, para a limpeza em lote nao custar uma insercao por linha.
-- Colunas copiadas: todas. Nenhuma das seis tabelas guarda segredo (hash de token, chave publica de
-- passkey ou segredo de segundo fator); mfa_sessions.factor_id e so o identificador do fator.
-- password_reset_tokens fica fora de proposito: e segredo de uso unico.
-- Rodar de novo da o mesmo resultado.
-- Reversao: supabase/rollbacks/20270110180000_registro_de_acesso_arquiva_antes_de_sair.sql
begin;

-- SECURITY DEFINER: quem apaga nao tem acesso ao arquivo; quem decide se pode apagar sao as regras da tabela.
create or replace function public.arquivar_exclusao()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, pg_temp
as $fn$
begin
  if tg_op = 'TRUNCATE' then
    execute format(
      'insert into public.registros_arquivados (tabela, chave, registro, arquivado_por) '
      'select $1, t.id::text, to_jsonb(t), $2 from public.%I t', tg_table_name)
      using tg_table_name, auth.uid();
  else
    insert into public.registros_arquivados (tabela, chave, registro, arquivado_por)
    select tg_table_name, r.id::text, to_jsonb(r), auth.uid() from removidas r;
  end if;
  return null;
end
$fn$;

revoke all on function public.arquivar_exclusao() from public, anon, authenticated;

do $liga$
declare
  v_tabela text;
begin
  foreach v_tabela in array array[
    'blocked_ips', 'ip_whitelist', 'login_attempts', 'mfa_sessions', 'new_device_alerts', 'user_devices']
  loop
    execute format('create or replace trigger arquiva_exclusao after delete on public.%I '
      'referencing old table as removidas for each statement execute function public.arquivar_exclusao()', v_tabela);
    execute format('create or replace trigger arquiva_esvaziamento before truncate on public.%I '
      'for each statement execute function public.arquivar_exclusao()', v_tabela);
  end loop;
end
$liga$;

commit;
