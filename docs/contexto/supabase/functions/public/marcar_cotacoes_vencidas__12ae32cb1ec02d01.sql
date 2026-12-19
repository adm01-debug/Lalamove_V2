CREATE OR REPLACE FUNCTION public.marcar_cotacoes_vencidas()
 RETURNS integer
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  WITH vencidas AS (
    UPDATE public.lalamove_quotations
       SET status = 'EXPIRED', updated_at = now()
     WHERE status = 'QUOTED'
       AND expires_at < now()
    RETURNING 1
  )
  SELECT count(*)::integer FROM vencidas;
$function$
