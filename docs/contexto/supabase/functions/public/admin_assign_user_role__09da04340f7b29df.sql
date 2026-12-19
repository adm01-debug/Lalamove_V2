CREATE OR REPLACE FUNCTION public.admin_assign_user_role(p_user_id uuid, p_role app_role, p_notes text DEFAULT NULL::text, p_expires_at timestamp with time zone DEFAULT NULL::timestamp with time zone, p_email text DEFAULT NULL::text)
 RETURNS user_roles
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'auth'
AS $function$
declare
  v_row public.user_roles;
  v_user_id uuid := p_user_id;
begin
  if not (public.has_role(auth.uid(), 'admin') and public.current_aal2()) then
    raise exception 'gestao de papeis exige admin com MFA validada (aal2)'
      using errcode = '42501';
  end if;

  if v_user_id is null and p_email is not null then
    select id into v_user_id from auth.users where lower(email) = lower(trim(p_email));
  end if;

  if v_user_id is null then
    raise exception 'usuario nao encontrado: informe uuid ou e-mail cadastrado'
      using errcode = '22023';
  end if;

  insert into public.user_roles as ur (user_id, role, is_active, notes, expires_at, assigned_by)
  values (v_user_id, p_role, true, p_notes, p_expires_at, auth.uid())
  on conflict (user_id, role) do update
     set is_active = true,
         notes = coalesce(excluded.notes, ur.notes),
         expires_at = excluded.expires_at,
         assigned_by = auth.uid()
  returning * into v_row;

  -- AR-2: mesmo padrao e mesma tolerancia do revoke.
  begin
    insert into public.audit_log (user_id, action, resource_type, resource_id, changes)
    values (auth.uid(), 'assign_role', 'user_roles', v_row.id,
            jsonb_build_object('user_id', v_user_id, 'role', p_role,
                               'expires_at', p_expires_at, 'notes', p_notes));
  exception when undefined_table or undefined_column then
    null;
  end;

  return v_row;
end;
$function$
