-- Item 858 da auditoria de 14/12: aprovar/rejeitar/classificar motorista so exigia
-- "usuario autenticado". A rota /approvals pede papel `manager` (App.tsx:190) e o
-- menu so mostra o item para manager, mas quem chamasse a RPC direto -- PostgREST,
-- script, conta sem papel nenhum -- decidia o cadastro de um motorista. Isso e
-- decisao sobre quem dirige pela empresa e nao pode depender da tela.
--
-- Correcao: guarda unica `exigir_papel_de_aprovacao()` (admin ou manager) chamada
-- como primeira instrucao das tres RPCs de decisao. O resto dos corpos fica
-- identico ao de 20261208090000_aprovacao_motorista_transacional.sql -- a
-- transacao unica fila+motorista e o retorno TRUE/FALSE continuam iguais.
--
-- Reverter: reaplicar 20261208090000 (as tres funcoes sem a guarda) e
-- DROP FUNCTION IF EXISTS public.exigir_papel_de_aprovacao();

CREATE OR REPLACE FUNCTION public.exigir_papel_de_aprovacao()
RETURNS void
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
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
$fn$;

REVOKE ALL ON FUNCTION public.exigir_papel_de_aprovacao() FROM PUBLIC, anon, authenticated;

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
