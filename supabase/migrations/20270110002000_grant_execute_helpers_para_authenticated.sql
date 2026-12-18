-- #779 / #854 (auditoria de 14/12, severidade alta).
--
-- 20260715164406_77606d9a-be67-4be6-b857-f0e760d12491.sql revoga EXECUTE de
-- PUBLIC, anon E authenticated nos seis helpers SECURITY DEFINER abaixo, e so
-- devolve para service_role. O comentario daquela migration afirma que as
-- funcoes "sao usadas dentro de policies (que rodam com owner)".
--
-- Isso nao procede: o PostgreSQL avalia a expressao USING/WITH CHECK de uma
-- policy com o papel da sessao, nao com o owner da tabela. Sem EXECUTE para
-- authenticated toda policy que chama has_role() responde
--   42501 permission denied for function has_role
-- e a consulta inteira falha.
--
-- Sao 185 policies de public chamando has_role() hoje. Em PRODUCAO o grant
-- existe nos seis helpers (conferido em 20240101 por
-- has_function_privilege: authenticated = true, anon = false); o repositorio
-- e que nao tem o GRANT de volta. Um banco recriado do zero (ambiente de
-- teste, restore, recuperacao de desastre) sobe com o sistema inacessivel:
-- todas as telas vazias ou com erro de permissao.
--
-- Esta migration alinha o repositorio a producao. Nao muda comportamento em
-- producao (o grant ja existe la) e nao abre nada para anon: quem entra com
-- login continua sujeito as mesmas policies.
--
-- Rollback:
--   revoke execute on function public.has_role(uuid, app_role)   from authenticated;
--   revoke execute on function public.has_permission(uuid, text) from authenticated;
--   revoke execute on function public.is_aal2()                  from authenticated;
--   revoke execute on function public.get_user_roles(uuid)       from authenticated;
--   revoke execute on function public.is_token_valid(text)       from authenticated;
--   revoke execute on function public.use_reset_token(text, inet) from authenticated;

grant execute on function public.has_role(uuid, app_role)    to authenticated;
grant execute on function public.has_permission(uuid, text)  to authenticated;
grant execute on function public.is_aal2()                   to authenticated;
grant execute on function public.get_user_roles(uuid)        to authenticated;
grant execute on function public.is_token_valid(text)        to authenticated;
grant execute on function public.use_reset_token(text, inet) to authenticated;

-- Garantia de que anon NAO ganhou nada de volta (o revoke de 20260715164406
-- continua valendo; este bloco apenas reprova a migration se algo escapar).
do $$
declare v_furo text;
begin
  select string_agg(p.proname, ', ')
    into v_furo
    from pg_proc p
   where p.pronamespace = 'public'::regnamespace
     and p.proname in ('has_role','has_permission','is_aal2',
                       'get_user_roles','is_token_valid','use_reset_token')
     and has_function_privilege('anon', p.oid, 'execute');
  if v_furo is not null then
    raise exception 'helper exposto a anon: %', v_furo;
  end if;
end $$;
