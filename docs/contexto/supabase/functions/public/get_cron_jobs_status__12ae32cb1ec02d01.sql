CREATE OR REPLACE FUNCTION public.get_cron_jobs_status()
 RETURNS TABLE(jobid bigint, schedule text, command text, nodename text, nodeport integer, database text, username text, active boolean, jobname text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  -- Mesma regra do requireRole do painel: quem nao e admin nao ve o comando
  -- agendado (pode conter URL interna e chave antiga). service_role (cron,
  -- jobs internos) passa: auth.uid() e NULL nesse contexto.
  IF auth.uid() IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.user_roles
     WHERE user_id = auth.uid() AND role = 'admin' AND is_active = true
  ) THEN
    RAISE EXCEPTION 'get_cron_jobs_status: acesso restrito a administradores'
      USING ERRCODE = '42501';
  END IF;

  RETURN QUERY SELECT * FROM cron.job;
END;
$function$
