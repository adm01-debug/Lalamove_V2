CREATE OR REPLACE FUNCTION public.eventos_invoke_despachante()
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_secret text;
  v_key    text;
begin
  if not exists (select 1 from public.evento_destinos d where d.ativo) then
    return null;
  end if;

  select s.decrypted_secret into v_secret
    from vault.decrypted_secrets s where s.name = 'promo_eventos_cron_secret' limit 1;
  if v_secret is null or pg_catalog.length(v_secret) < 32 then
    raise warning 'eventos_invoke_despachante: vault.promo_eventos_cron_secret ausente ou curto; nada enviado';
    return null;
  end if;

  if not exists (
    select 1 from public.outbox_entregas e
     where (e.status in ('pendente', 'erro') and e.proxima_tentativa_em <= pg_catalog.now())
        or (e.status = 'enviando' and e.reservado_em < pg_catalog.now() - interval '5 minutes')
  ) then
    return null;
  end if;

  select s.decrypted_secret into v_key
    from vault.decrypted_secrets s where s.name = 'dispatcher_key' limit 1;
  if v_key is null then
    raise warning 'eventos_invoke_despachante: vault.dispatcher_key ausente';
    return null;
  end if;

  return net.http_post(
    url := 'https://iecgydonctmabiijadsf.supabase.co/functions/v1/eventos-despachante',
    headers := pg_catalog.jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', v_secret,
      'apikey', v_key,
      'Authorization', 'Bearer ' || v_key
    ),
    body := '{}'::pg_catalog.jsonb,
    timeout_milliseconds := 25000
  );
end;
$function$
