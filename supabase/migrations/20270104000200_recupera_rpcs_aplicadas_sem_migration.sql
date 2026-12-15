-- Recupera do banco 6 funcoes que existiam em producao sem nenhuma migration no
-- repositorio: foram aplicadas direto no SQL editor e o codigo nunca foi
-- commitado. Sem este arquivo, recriar o projeto do zero perdia o RBAC
-- administrativo (admin_assign/list/revoke_user_role), o gate de MFA
-- (current_aal2, chamada por todas as admin_*) e o executor MCP
-- (mcp_exec, mcp_exec_many).
--
-- Corpo capturado com `supabase db dump --schema public` em 2026-12-15.
-- Privilegios conferidos no dump: todas com REVOKE ALL FROM PUBLIC;
-- mcp_exec/mcp_exec_many so service_role; admin_* e current_aal2 tambem para
-- authenticated, porque checam has_role(admin) e aal2 no proprio corpo.

-- ===== current_aal2 =====
CREATE OR REPLACE FUNCTION "public"."current_aal2"() RETURNS boolean
    LANGUAGE "sql" STABLE
    SET "search_path" TO 'pg_catalog', 'pg_temp'
    AS $$
  select coalesce((auth.jwt() ->> 'aal') = 'aal2', false);
$$;

REVOKE ALL ON FUNCTION "public"."current_aal2"() FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."current_aal2"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."current_aal2"() TO "service_role";

-- ===== admin_list_user_roles =====
CREATE OR REPLACE FUNCTION "public"."admin_list_user_roles"() RETURNS TABLE("id" "uuid", "user_id" "uuid", "role" "public"."app_role", "is_active" boolean, "notes" "text", "expires_at" timestamp with time zone, "assigned_by" "uuid", "created_at" timestamp with time zone, "email" "text")
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public', 'auth'
    AS $$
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
$$;

REVOKE ALL ON FUNCTION "public"."admin_list_user_roles"() FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."admin_list_user_roles"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."admin_list_user_roles"() TO "service_role";

-- ===== admin_assign_user_role =====
CREATE OR REPLACE FUNCTION "public"."admin_assign_user_role"("p_user_id" "uuid", "p_role" "public"."app_role", "p_notes" "text" DEFAULT NULL::"text", "p_expires_at" timestamp with time zone DEFAULT NULL::timestamp with time zone, "p_email" "text" DEFAULT NULL::"text") RETURNS "public"."user_roles"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public', 'auth'
    AS $$
declare
  v_row public.user_roles;
  v_user_id uuid := p_user_id;
begin
  if not (public.has_role(auth.uid(), 'admin') and public.current_aal2()) then
    raise exception 'gestao de papeis exige admin com MFA validada (aal2)'
      using errcode = '42501';
  end if;

  -- Atribui??o por e-mail: o painel n?o tem a lista de toda a base, ent?o o
  -- e-mail ? a forma natural de identificar quem recebe o papel.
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

  return v_row;
end;
$$;

REVOKE ALL ON FUNCTION "public"."admin_assign_user_role"("p_user_id" "uuid", "p_role" "public"."app_role", "p_notes" "text", "p_expires_at" timestamp with time zone, "p_email" "text") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."admin_assign_user_role"("p_user_id" "uuid", "p_role" "public"."app_role", "p_notes" "text", "p_expires_at" timestamp with time zone, "p_email" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."admin_assign_user_role"("p_user_id" "uuid", "p_role" "public"."app_role", "p_notes" "text", "p_expires_at" timestamp with time zone, "p_email" "text") TO "service_role";

-- ===== admin_revoke_user_role =====
CREATE OR REPLACE FUNCTION "public"."admin_revoke_user_role"("p_user_id" "uuid", "p_role" "public"."app_role") RETURNS "public"."user_roles"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public', 'auth'
    AS $$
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
$$;

REVOKE ALL ON FUNCTION "public"."admin_revoke_user_role"("p_user_id" "uuid", "p_role" "public"."app_role") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."admin_revoke_user_role"("p_user_id" "uuid", "p_role" "public"."app_role") TO "authenticated";
GRANT ALL ON FUNCTION "public"."admin_revoke_user_role"("p_user_id" "uuid", "p_role" "public"."app_role") TO "service_role";

-- ===== mcp_exec =====
CREATE OR REPLACE FUNCTION "public"."mcp_exec"("sql" "text", "max_rows" integer DEFAULT 200) RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'pg_catalog', 'public'
    AS $_$
declare
  q text := regexp_replace(sql, '[;\s]+$', '');
  lim int := greatest(coalesce(max_rows, 200), 0);
  rec record; rows jsonb := '[]'::jsonb; n int := 0; affected bigint; t0 timestamptz := clock_timestamp();
begin
  begin
    for rec in execute q loop
      n := n + 1;
      if n <= lim then rows := rows || to_jsonb(rec); end if;
    end loop;
    return jsonb_build_object('rows', rows, 'row_count', n, 'truncated', n > lim, 'ms', round(extract(epoch from clock_timestamp()-t0)*1000));
  exception
    when query_canceled or lock_not_available then raise;
    when others then null;
  end;
  execute q;
  get diagnostics affected = row_count;
  return jsonb_build_object('ok', true, 'rows_affected', affected, 'ms', round(extract(epoch from clock_timestamp()-t0)*1000));
end
$_$;

REVOKE ALL ON FUNCTION "public"."mcp_exec"("sql" "text", "max_rows" integer) FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."mcp_exec"("sql" "text", "max_rows" integer) TO "service_role";

-- ===== mcp_exec_many =====
CREATE OR REPLACE FUNCTION "public"."mcp_exec_many"("statements" "text"[], "max_rows" integer DEFAULT 100) RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'pg_catalog', 'public'
    AS $$
declare i int; n int := coalesce(array_length(statements, 1), 0); res jsonb := '[]'::jsonb; t0 timestamptz := clock_timestamp();
begin
  for i in 1 .. n loop
    res := res || jsonb_build_object('i', i, 'sql', left(statements[i], 200), 'result', public.mcp_exec(statements[i], max_rows));
  end loop;
  return jsonb_build_object('ok', true, 'count', n, 'results', res, 'ms', round(extract(epoch from clock_timestamp()-t0)*1000));
end
$$;

REVOKE ALL ON FUNCTION "public"."mcp_exec_many"("statements" "text"[], "max_rows" integer) FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."mcp_exec_many"("statements" "text"[], "max_rows" integer) TO "service_role";
