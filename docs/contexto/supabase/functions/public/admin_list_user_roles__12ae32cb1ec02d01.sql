CREATE OR REPLACE FUNCTION public.admin_list_user_roles()
 RETURNS TABLE(id uuid, user_id uuid, role app_role, is_active boolean, notes text, expires_at timestamp with time zone, assigned_by uuid, created_at timestamp with time zone, email text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'auth'
AS $function$
begin
  if not (public.has_role(auth.uid(), 'admin') and public.current_aal2()) then
    raise exception 'gestao de papeis exige admin com MFA validada (aal2)'
      using errcode = '42501';
  end if;

  return query
    select ur.id, ur.user_id, ur.role, ur.is_active, ur.notes, ur.expires_at,
           ur.assigned_by, ur.created_at, u.email::text
      from public.user_roles ur
      left join auth.users u on u.id = ur.user_id
     order by ur.role, ur.created_at;
end;
$function$
