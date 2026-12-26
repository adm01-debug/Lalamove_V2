CREATE OR REPLACE FUNCTION public.eventos_cron_valido(p_token text)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if p_token is null or length(p_token) < 32 or to_regclass('vault.decrypted_secrets') is null then
    return false;
  end if;
  return exists (
    select 1 from vault.decrypted_secrets s
     where s.name = 'promo_eventos_cron_secret' and s.decrypted_secret = p_token
  );
end;
$function$
