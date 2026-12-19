CREATE OR REPLACE FUNCTION public.exigir_papel_de_aprovacao()
 RETURNS void
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'aprovacao exige usuario autenticado' USING ERRCODE = '42501';
  END IF;
  IF NOT (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    OR public.has_role(auth.uid(), 'manager'::public.app_role)
  ) THEN
    RAISE EXCEPTION 'aprovacao de motorista exige papel admin ou manager' USING ERRCODE = '42501';
  END IF;
END;
$function$
