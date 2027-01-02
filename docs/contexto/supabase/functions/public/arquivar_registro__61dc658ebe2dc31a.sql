CREATE OR REPLACE FUNCTION public.arquivar_registro(p_tabela text, p_chave text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
AS $function$
declare
  v_uid    uuid := auth.uid();
  v_filtro text := 't.id = $1::uuid';
  v_linhas integer;
begin
  if v_uid is null then
    raise exception 'E167: arquivar exige usuario identificado' using errcode = '42501';
  end if;

  if p_tabela = 'contacts' then
    v_filtro := 't.id = $1::uuid and t.owner_id = $2';
  elsif p_tabela in ('driver_incidents', 'webhook_events', 'alert_configurations', 'notification_optouts') then
    if not public.has_role(v_uid, 'admin'::public.app_role)
       or (p_tabela = 'alert_configurations' and not public.current_aal2()) then
      raise exception 'E167: sem permissao para arquivar' using errcode = '42501';
    end if;
    if p_tabela = 'notification_optouts' then
      v_filtro := 't.phone = $1';
    end if;
  else
    raise exception 'E167: tabela sem arquivamento' using errcode = '22023';
  end if;

  -- Um comando so: ou a linha vai inteira para o arquivo, ou nada muda.
  execute format(
    'with movido as (delete from public.%I t where %s returning *) '
    'insert into public.registros_arquivados (tabela, chave, registro, arquivado_por) '
    'select $3, $1, to_jsonb(movido), $2 from movido', p_tabela, v_filtro)
    using p_chave, v_uid, p_tabela;
  get diagnostics v_linhas = row_count;
  return v_linhas > 0;
end
$function$
