CREATE OR REPLACE FUNCTION public.admin_revoke_user_role(p_user_id uuid, p_role app_role)
 RETURNS user_roles
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'auth'
AS $function$
declare
  v_row public.user_roles;
begin
  if not (public.has_role(auth.uid(), 'admin') and public.current_aal2()) then
    raise exception 'gestao de papeis exige admin com MFA validada (aal2)'
      using errcode = '42501';
  end if;

  update public.user_roles
     set is_active = false
   where user_id = p_user_id
     and role = p_role
  returning * into v_row;

  if v_row.id is null then
    raise exception 'papel % nao encontrado para o usuario', p_role
      using errcode = '22023';
  end if;

  begin
    insert into public.audit_log (user_id, action, resource_type, resource_id, changes)
    values (auth.uid(), 'revoke_role', 'user_roles', v_row.id,
            jsonb_build_object('user_id', p_user_id, 'role', p_role));
  exception when undefined_table or undefined_column then
    null;
  end;

  return v_row;
end;
$function$
