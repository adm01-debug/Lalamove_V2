-- E167: roda no banco de ensaio (estrutura real) e no run.sh, depois do setup. Dados ficticios.
-- Tudo numa transacao desfeita no fim. Qualquer assert falso derruba o script.
\set ON_ERROR_STOP on
begin;
insert into auth.users (id, email) values
  ('e1670000-0000-0000-0000-000000000001', 'admin@exemplo.invalid'),
  ('e1670000-0000-0000-0000-000000000002', 'dono@exemplo.invalid');
delete from public.user_roles where user_id::text like 'e1670000-%';
insert into public.user_roles (user_id, role) values ('e1670000-0000-0000-0000-000000000001', 'admin');
insert into public.drivers (id, name) values ('e1670000-0000-0000-0000-00000000d001', 'Motorista Ficticio');
insert into public.contacts (id, owner_id, name, phone_e164, kind)
  values ('e1670000-0000-0000-0000-00000000c001', 'e1670000-0000-0000-0000-000000000002', 'Contato Ficticio', '+5500000000001', 'sender');
insert into public.driver_incidents (id, driver_id, type, severity, description)
  values ('e1670000-0000-0000-0000-00000000a001', 'e1670000-0000-0000-0000-00000000d001', 'ROUTE_DEVIATION', 'LOW', 'teste');
insert into public.webhook_events (id, event_type, raw_payload) values ('e1670000-0000-0000-0000-00000000e001', 'TESTE', '{}');
insert into public.alert_configurations (id, alert_type, channel) values ('e1670000-0000-0000-0000-00000000f001', 'DRIVER_BLOCKED', 'email');
insert into public.notification_optouts (phone, reason) values ('+5500000000002', 'teste');

-- Roda o comando como o app roda: papel authenticated, usuario e nivel dados. Devolve o erro ou o resultado.
create function pg_temp.como(p_uid text, p_aal text, p_sql text) returns text language plpgsql as $f$
declare r text;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'aal', p_aal, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', p_uid, true);
  set local role authenticated;
  begin
    execute p_sql into r;
  exception when others then
    r := 'ERRO ' || sqlstate;
  end;
  reset role;
  return r;
end $f$;

do $t$
declare
  admin constant text := 'e1670000-0000-0000-0000-000000000001';
  dono  constant text := 'e1670000-0000-0000-0000-000000000002';
  alvo record;
  aal text;
  t text;
begin
  foreach t in array array['contacts','driver_approval_queue','alerts_sent','notification_optouts',
                           'driver_incidents','webhook_events','alert_configurations','drivers','lalamove_orders','lalamove_stops'] loop
    continue when to_regclass('public.' || t) is null;
    foreach aal in array array['aal1','aal2'] loop
      assert pg_temp.como(admin, aal, format('delete from public.%I returning 1', t)) = 'ERRO 42501', 'admin apagou em ' || t;
      assert pg_temp.como(dono, aal, format('delete from public.%I returning 1', t)) = 'ERRO 42501', 'usuario apagou em ' || t;
    end loop;
  end loop;

  -- Quem nao pode, nao arquiva; contato de outra pessoa nao sai.
  assert pg_temp.como(admin, 'aal2', $q$select public.arquivar_registro('contacts','e1670000-0000-0000-0000-00000000c001')$q$) = 'false', 'arquivou contato alheio';
  assert pg_temp.como(dono, 'aal2', $q$select public.arquivar_registro('notification_optouts','+5500000000002')$q$) = 'ERRO 42501', 'sem papel arquivou opt-out';
  assert pg_temp.como(admin, 'aal1', $q$select public.arquivar_registro('alert_configurations','e1670000-0000-0000-0000-00000000f001')$q$) = 'ERRO 42501', 'configuracao sem segundo fator';
  assert pg_temp.como(admin, 'aal2', $q$select public.arquivar_registro('user_roles','x')$q$) = 'ERRO 22023', 'aceitou tabela de fora';

  for alvo in select * from (values
    (dono, 'contacts', 'e1670000-0000-0000-0000-00000000c001'),
    (admin, 'driver_incidents', 'e1670000-0000-0000-0000-00000000a001'),
    (admin, 'webhook_events', 'e1670000-0000-0000-0000-00000000e001'),
    (admin, 'alert_configurations', 'e1670000-0000-0000-0000-00000000f001'),
    (admin, 'notification_optouts', '+5500000000002')) v(uid, tabela, chave)
  loop
    assert pg_temp.como(alvo.uid, 'aal2', format('select public.arquivar_registro(%L,%L)', alvo.tabela, alvo.chave)) = 'true', 'nao arquivou ' || alvo.tabela;
    -- Repetir nao cria segunda copia nem finge sucesso.
    assert pg_temp.como(alvo.uid, 'aal2', format('select public.arquivar_registro(%L,%L)', alvo.tabela, alvo.chave)) = 'false', 'falso sucesso em ' || alvo.tabela;
    assert (select count(*) from public.registros_arquivados a
             where a.tabela = alvo.tabela and a.chave = alvo.chave and a.arquivado_por = alvo.uid::uuid
               and alvo.chave in (a.registro->>'id', a.registro->>'phone')) = 1, 'registro perdido em ' || alvo.tabela;
  end loop;

  assert pg_temp.como(admin, 'aal2', 'delete from public.registros_arquivados returning 1') = 'ERRO 42501', 'apagou o arquivo';
  -- O mesmo telefone volta a ser cadastrado depois de arquivado.
  assert pg_temp.como(dono, 'aal1', format($q$insert into public.contacts (owner_id,name,phone_e164,kind) values (%L,'Contato Ficticio','+5500000000001','sender') returning 'ok'$q$, dono)) = 'ok', 'nao recadastrou';
end
$t$;

do $c$
begin
  begin
    delete from auth.users where id = 'e1670000-0000-0000-0000-000000000002';
    raise exception 'apagar a conta levou o contato junto';
  exception when foreign_key_violation then null;
  end;
end $c$;
rollback;
\echo 'E167_OK nada de dado de pessoa se apaga; arquivar guarda o registro'
