-- E167: roda no banco de ensaio (estrutura real) e no run.sh, depois dos setups. Dados ficticios.
-- Tudo numa transacao desfeita no fim. Qualquer assert falso derruba o script.
\set ON_ERROR_STOP on
begin;
insert into auth.users (id, email) values
  ('e167b000-0000-0000-0000-000000000001', 'admin@exemplo.invalid'),
  ('e167b000-0000-0000-0000-000000000002', 'dono@exemplo.invalid'),
  ('e167b000-0000-0000-0000-000000000003', 'outro@exemplo.invalid'),
  ('e167b000-0000-0000-0000-000000000004', 'gerente@exemplo.invalid'),
  ('e167b000-0000-0000-0000-000000000005', 'operador@exemplo.invalid');
delete from public.user_roles where user_id::text like 'e167b000-%';
insert into public.user_roles (user_id, role) values
  ('e167b000-0000-0000-0000-000000000001', 'admin'),
  ('e167b000-0000-0000-0000-000000000002', 'viewer'),
  ('e167b000-0000-0000-0000-000000000003', 'viewer'),
  ('e167b000-0000-0000-0000-000000000004', 'manager'),
  ('e167b000-0000-0000-0000-000000000005', 'operator');

-- Roda o comando como o app roda: papel, usuario e nivel dados. Devolve quantas linhas sairam ou o erro.
create function pg_temp.como(p_papel text, p_uid text, p_aal text, p_sql text) returns text language plpgsql as $f$
declare r text; n bigint;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'aal', p_aal, 'role', p_papel)::text, true);
  perform set_config('request.jwt.claim.sub', p_uid, true);
  execute format('set local role %I', p_papel);
  begin
    execute p_sql;
    get diagnostics n = row_count;
    r := n::text;
  exception when others then
    r := 'ERRO ' || sqlstate;
  end;
  reset role;
  perform set_config('request.jwt.claims', '', true);
  perform set_config('request.jwt.claim.sub', '', true);
  return r;
end $f$;

-- Uma linha em cada tabela, do usuario "dono", sempre com o mesmo id.
create function pg_temp.semear() returns void language sql as $f$
  insert into public.blocked_ips (id, ip_address, reason) values ('e167b000-0000-0000-0000-0000000000b1', '192.0.2.1', 'teste');
  insert into public.ip_whitelist (id, ip_address, description) values ('e167b000-0000-0000-0000-0000000000b2', '192.0.2.2', 'teste');
  insert into public.login_attempts (id, email, ip_address) values ('e167b000-0000-0000-0000-0000000000b3', 'dono@exemplo.invalid', '192.0.2.3');
  insert into public.mfa_sessions (id, user_id, factor_id) values ('e167b000-0000-0000-0000-0000000000b4', 'e167b000-0000-0000-0000-000000000002', 'fator-ficticio');
  insert into public.user_devices (id, user_id, device_fingerprint) values ('e167b000-0000-0000-0000-0000000000b5', 'e167b000-0000-0000-0000-000000000002', 'aparelho-ficticio');
  insert into public.new_device_alerts (id, user_id, device_id) values ('e167b000-0000-0000-0000-0000000000b6', 'e167b000-0000-0000-0000-000000000002', 'e167b000-0000-0000-0000-0000000000b5');
$f$;

create temp table casos (papel text, uid text, aal text);
insert into casos
  select 'authenticated', 'e167b000-0000-0000-0000-00000000000' || u, a
    from unnest(array['1','2','3','4','5']) u, unnest(array['aal1','aal2']) a;
insert into casos values ('anon', '', 'aal1'), ('service_role', '', 'aal1');

-- 1. Cada tabela, por papel: saiu da tabela viva = esta inteira no arquivo; nao saiu = arquivo intocado.
do $t$
declare
  c record; t text; v_id text; v_saiu text; v_antes jsonb; v_arq record; n bigint; v_pode boolean;
begin
  foreach t in array array['blocked_ips','ip_whitelist','login_attempts','mfa_sessions','new_device_alerts','user_devices'] loop
    for c in select * from casos loop
      perform pg_temp.semear();
      execute format('select id::text, to_jsonb(x) from public.%I x where id::text like ''e167b000-%%''', t) into v_id, v_antes;
      select count(*) into n from public.registros_arquivados;
      v_saiu := pg_temp.como(c.papel, c.uid, c.aal, format('delete from public.%I where id = %L', t, v_id));
      v_pode := c.papel = 'service_role'
        or (c.papel = 'authenticated' and case t
              when 'login_attempts' then false
              when 'blocked_ips' then c.uid like '%1'
              when 'ip_whitelist' then c.uid like '%1' and c.aal = 'aal2'
              when 'user_devices' then c.uid like '%2'   -- o admin so apaga o que enxerga
              else c.uid like '%2' end);
      assert (v_saiu = '1') = v_pode, format('%s: %s %s %s devolveu %s', t, c.papel, c.uid, c.aal, v_saiu);
      if v_saiu = '1' then
        select * into v_arq from public.registros_arquivados where tabela = t and chave = v_id;
        assert v_arq.registro = v_antes, 'copia incompleta em ' || t;
        assert v_arq.arquivado_por is not distinct from nullif(c.uid, '')::uuid, 'autor errado em ' || t;
        if t = 'user_devices' then
          assert exists (select 1 from public.registros_arquivados where tabela = 'new_device_alerts'), 'aviso em cascata sem copia';
        end if;
      else
        assert (select count(*) from public.registros_arquivados) = n, 'arquivou sem apagar em ' || t;
      end if;
      -- limpa o que sobrou para a proxima rodada (a transacao inteira e desfeita no fim)
      delete from public.blocked_ips where id::text like 'e167b000-%';
      delete from public.ip_whitelist where id::text like 'e167b000-%';
      delete from public.login_attempts where id::text like 'e167b000-%';
      delete from public.mfa_sessions where id::text like 'e167b000-%';
      delete from public.user_devices where id::text like 'e167b000-%';
      delete from public.registros_arquivados where chave like 'e167b000-%';
    end loop;
  end loop;
end $t$;

-- 2. Usuario comum nao le o arquivo.
do $t$
begin
  assert pg_temp.como('authenticated', 'e167b000-0000-0000-0000-000000000001', 'aal2', 'select * from public.registros_arquivados') = 'ERRO 42501', 'admin leu o arquivo';
  assert pg_temp.como('authenticated', 'e167b000-0000-0000-0000-000000000002', 'aal2', 'select * from public.registros_arquivados') = 'ERRO 42501', 'usuario leu o arquivo';
  assert pg_temp.como('anon', '', 'aal1', 'select * from public.registros_arquivados') = 'ERRO 42501', 'anonimo leu o arquivo';
end $t$;

-- 3. A rotina de limpeza: o que ela tira vai para o arquivo, sem autor.
do $t$
declare n integer;
begin
  insert into public.login_attempts (email, ip_address, last_attempt_at)
    select 'rotina@exemplo.invalid', '192.0.2.9', now() - interval '8 days' from generate_series(1, 3);
  n := public.cleanup_old_login_attempts();
  assert n >= 3, 'rotina apagou ' || n;
  assert (select count(*) from public.registros_arquivados
           where tabela = 'login_attempts' and registro ->> 'email' = 'rotina@exemplo.invalid' and arquivado_por is null) = 3,
    'rotina perdeu linha';
end $t$;

-- 4. TRUNCATE tambem copia.
do $t$
declare n bigint;
begin
  perform pg_temp.semear();
  truncate public.user_devices, public.new_device_alerts;
  select count(*) into n from public.registros_arquivados
   where chave in ('e167b000-0000-0000-0000-0000000000b5', 'e167b000-0000-0000-0000-0000000000b6');
  assert n = 2, 'truncate perdeu linha: ' || n;
end $t$;

-- 5. Se a copia falhar, nada e apagado.
alter table public.registros_arquivados add constraint e167_falha check (false) not valid;
do $t$
declare t text; antes bigint; depois bigint;
begin
  insert into public.user_devices (id, user_id, device_fingerprint) values ('e167b000-0000-0000-0000-0000000000c5', 'e167b000-0000-0000-0000-000000000002', 'x');
  insert into public.new_device_alerts (user_id, device_id) values ('e167b000-0000-0000-0000-000000000002', 'e167b000-0000-0000-0000-0000000000c5');
  insert into public.mfa_sessions (user_id, factor_id) values ('e167b000-0000-0000-0000-000000000002', 'x');
  insert into public.login_attempts (email, ip_address) values ('falha@exemplo.invalid', '192.0.2.8');
  insert into public.blocked_ips (ip_address, reason) values ('192.0.2.7', 'falha') on conflict (ip_address) do nothing;
  insert into public.ip_whitelist (ip_address, description) values ('192.0.2.6', 'falha');
  foreach t in array array['blocked_ips','ip_whitelist','login_attempts','mfa_sessions','new_device_alerts','user_devices'] loop
    execute format('select count(*) from public.%I', t) into antes;
    begin
      execute format('delete from public.%I', t);
      raise exception 'apagou sem copia em %', t;
    exception when check_violation then null;
    end;
    execute format('select count(*) from public.%I', t) into depois;
    assert antes > 0 and antes = depois, format('%s: %s linhas antes, %s depois', t, antes, depois);
  end loop;
end $t$;

select 'E167B_OK registro de acesso sai da tabela viva e fica no arquivo' as resultado;
rollback;
