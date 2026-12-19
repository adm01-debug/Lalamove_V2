CREATE OR REPLACE FUNCTION public.rejeitar_motorista_da_fila(p_approval_id uuid, p_notes text DEFAULT NULL::text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_driver_id uuid;
  v_linhas integer;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'rejeicao exige usuario autenticado' USING ERRCODE = '42501';
  END IF;

  IF NOT (public.has_role(auth.uid(), 'admin'::public.app_role)
       OR public.has_role(auth.uid(), 'manager'::public.app_role)) THEN
    RAISE EXCEPTION 'rejeicao de motorista exige papel admin ou manager'
      USING ERRCODE = '42501';
  END IF;

  UPDATE public.driver_approval_queue
     SET status = 'REJECTED',
         reviewed_at = now(),
         reviewed_by = auth.uid(),
         decision_notes = COALESCE(p_notes, 'Rejeitado manualmente')
   WHERE id = p_approval_id
     AND status = 'PENDING'
  RETURNING driver_id INTO v_driver_id;

  IF v_driver_id IS NULL THEN
    RETURN false;
  END IF;

  UPDATE public.drivers
     SET status = 'BLOCKED'
   WHERE id = v_driver_id
     AND status = 'PENDING_APPROVAL';
  GET DIAGNOSTICS v_linhas = ROW_COUNT;

  IF v_linhas = 0 THEN
    RAISE EXCEPTION 'motorista nao esta mais aguardando aprovacao'
      USING ERRCODE = 'P0001';
  END IF;

  RETURN true;
END;
$function$
