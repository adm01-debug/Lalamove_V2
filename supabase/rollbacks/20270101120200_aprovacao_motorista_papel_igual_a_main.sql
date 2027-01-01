-- Volta da 20270101120200: restaura as tres RPCs com o corpo da main (20270104000000), sem a
-- exigencia de 2FA. Volta da 20270101120100: restaura as mesmas tres RPCs com a checagem inline
-- que esta no ar (sem 2FA). Ver supabase/rollbacks/20270101120200_*.sql e 20270101120100_*.sql.

BEGIN;

CREATE OR REPLACE FUNCTION public.aprovar_motorista_da_fila(
  p_approval_id uuid,
  p_notes text DEFAULT NULL
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_driver_id uuid;
  v_linhas integer;
BEGIN
  PERFORM public.exigir_papel_de_aprovacao();

  UPDATE public.driver_approval_queue
     SET status = 'APPROVED',
         reviewed_at = now(),
         reviewed_by = auth.uid(),
         decision_notes = COALESCE(p_notes, 'Aprovado manualmente')
   WHERE id = p_approval_id
     AND status = 'PENDING'
  RETURNING driver_id INTO v_driver_id;

  IF v_driver_id IS NULL THEN
    RETURN false;
  END IF;

  UPDATE public.drivers
     SET status = 'APPROVED'
   WHERE id = v_driver_id
     AND status = 'PENDING_APPROVAL';
  GET DIAGNOSTICS v_linhas = ROW_COUNT;

  IF v_linhas = 0 THEN
    RAISE EXCEPTION 'motorista nao esta mais aguardando aprovacao'
      USING ERRCODE = 'P0001';
  END IF;

  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.rejeitar_motorista_da_fila(
  p_approval_id uuid,
  p_notes text DEFAULT NULL
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_driver_id uuid;
  v_linhas integer;
BEGIN
  PERFORM public.exigir_papel_de_aprovacao();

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
$$;

CREATE OR REPLACE FUNCTION public.classificar_motorista_da_fila(
  p_approval_id uuid,
  p_queue_status public.approval_status,
  p_driver_status public.driver_status,
  p_risk_level text,
  p_risk_score numeric,
  p_notes text,
  p_blacklist_reason text,
  p_whitelisted boolean
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_driver_id uuid;
  v_linhas integer;
BEGIN
  PERFORM public.exigir_papel_de_aprovacao();

  UPDATE public.driver_approval_queue
     SET status = p_queue_status,
         reviewed_at = now(),
         reviewed_by = auth.uid(),
         decision_notes = p_notes
   WHERE id = p_approval_id
     AND status = 'PENDING'
  RETURNING driver_id INTO v_driver_id;

  IF v_driver_id IS NULL THEN
    RETURN false;
  END IF;

  UPDATE public.drivers
     SET status = p_driver_status,
         whitelisted = p_whitelisted,
         blacklisted = NOT p_whitelisted,
         risk_level = p_risk_level,
         risk_score = p_risk_score,
         blacklist_reason = p_blacklist_reason
   WHERE id = v_driver_id
     AND status = 'PENDING_APPROVAL';
  GET DIAGNOSTICS v_linhas = ROW_COUNT;

  IF v_linhas = 0 THEN
    RAISE EXCEPTION 'motorista nao esta mais aguardando aprovacao'
      USING ERRCODE = 'P0001';
  END IF;

  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.aprovar_motorista_da_fila(uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.rejeitar_motorista_da_fila(uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.classificar_motorista_da_fila(uuid, public.approval_status, public.driver_status, text, numeric, text, text, boolean) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.aprovar_motorista_da_fila(uuid, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.rejeitar_motorista_da_fila(uuid, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.classificar_motorista_da_fila(uuid, public.approval_status, public.driver_status, text, numeric, text, text, boolean) TO authenticated, service_role;

COMMIT;
