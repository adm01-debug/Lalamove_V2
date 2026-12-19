CREATE OR REPLACE FUNCTION public.listar_operadores_mensagem(p_ids uuid[])
 RETURNS TABLE(id uuid, nome text, email text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  IF NOT (
    public.has_role(auth.uid(), 'operator'::public.app_role)
    OR public.has_role(auth.uid(), 'manager'::public.app_role)
    OR public.has_role(auth.uid(), 'admin'::public.app_role)
  ) THEN
    RETURN;
  END IF;

  RETURN QUERY
  WITH alvo AS (
    SELECT DISTINCT u AS id
    FROM unnest(COALESCE(p_ids, ARRAY[]::uuid[])) AS u
    LIMIT 50
  )
  SELECT alvo.id,
         COALESCE(NULLIF(c.nome_social, ''), c.nome) AS nome,
         COALESCE(c.email, au.email)                  AS email
  FROM alvo
  LEFT JOIN auth.users au ON au.id = alvo.id
  LEFT JOIN LATERAL (
    SELECT ec.nome, ec.nome_social, ec.email
    FROM public.ext_colaboradores ec
    WHERE ec.email IS NOT NULL
      AND au.email IS NOT NULL
      AND lower(ec.email) = lower(au.email)
    ORDER BY ec.data_demissao NULLS FIRST
    LIMIT 1
  ) AS c ON true;
END;
$function$
