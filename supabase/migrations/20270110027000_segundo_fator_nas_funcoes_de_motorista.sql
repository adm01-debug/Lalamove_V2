-- E166: Cancelar, editar e configurar exigem papel e 2FA no banco.
--
-- As policies das tabelas ja exigem papel + segundo fator (current_aal2) em
-- 20261231123000 e 20270110003000. As tres RPCs de decisao da fila de motorista
-- (aprovar_motorista_da_fila, rejeitar_motorista_da_fila e
-- classificar_motorista_da_fila) sao SECURITY DEFINER, tem EXECUTE para
-- authenticated e, em producao, so conferem o papel: quem tem admin ou manager e
-- entrou so com a senha (aal1) mudava o cadastro do motorista chamando a RPC
-- direto pelo PostgREST, sem passar pelas policies que exigem 2FA.
--
-- Correcao: o segundo fator entra na mesma condicao de papel, dentro das tres
-- funcoes. O corpo de cada uma continua igual ao que esta no ar (o do repo,
-- 20270104000000, chamava exigir_papel_de_aprovacao; aqui a guarda e inline,
-- como em producao). A transacao unica fila + motorista e o retorno TRUE/FALSE
-- continuam iguais. Quem ja tem 2FA (aal2) e admin/manager nao sente diferenca.
--
-- Idempotente (CREATE OR REPLACE com a mesma assinatura). Rodar de novo da o
-- mesmo resultado. Volta: supabase/rollbacks/, mesmo nome.

BEGIN;

CREATE OR REPLACE FUNCTION public.aprovar_motorista_da_fila(
  p_approval_id uuid,
  p_notes text DEFAULT NULL
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_driver_id uuid;
  v_linhas integer;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'aprovacao exige usuario autenticado' USING ERRCODE = '42501';
  END IF;

  -- Item 858: decidir fila de motorista e privilegio de admin/manager.
  IF NOT (public.has_role(auth.uid(), 'admin'::public.app_role)
       OR public.has_role(auth.uid(), 'manager'::public.app_role)) THEN
    RAISE EXCEPTION 'aprovacao de motorista exige papel admin ou manager'
      USING ERRCODE = '42501';
  END IF;

  -- E166: a mesma escrita exige segundo fator (login com 2FA).
  IF NOT public.current_aal2() THEN
    RAISE EXCEPTION 'aprovacao de motorista exige segundo fator (2FA)'
      USING ERRCODE = '42501';
  END IF;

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
SET search_path = public, pg_temp
AS $$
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

  -- E166: a mesma escrita exige segundo fator (login com 2FA).
  IF NOT public.current_aal2() THEN
    RAISE EXCEPTION 'rejeicao de motorista exige segundo fator (2FA)'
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
SET search_path = public, pg_temp
AS $$
DECLARE
  v_driver_id uuid;
  v_linhas integer;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'classificacao exige usuario autenticado' USING ERRCODE = '42501';
  END IF;

  IF NOT (public.has_role(auth.uid(), 'admin'::public.app_role)
       OR public.has_role(auth.uid(), 'manager'::public.app_role)) THEN
    RAISE EXCEPTION 'classificacao de motorista exige papel admin ou manager'
      USING ERRCODE = '42501';
  END IF;

  -- E166: a mesma escrita exige segundo fator (login com 2FA).
  IF NOT public.current_aal2() THEN
    RAISE EXCEPTION 'classificacao de motorista exige segundo fator (2FA)'
      USING ERRCODE = '42501';
  END IF;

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

-- Least privilege: o guard do CI cobra REVOKE explicito em toda migration com
-- SECURITY DEFINER. Os grants ficam como em producao: so quem esta logado
-- (authenticated) e o servidor (service_role) executam, nunca anon.
REVOKE ALL ON FUNCTION public.aprovar_motorista_da_fila(uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.rejeitar_motorista_da_fila(uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.classificar_motorista_da_fila(uuid, public.approval_status, public.driver_status, text, numeric, text, text, boolean) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.aprovar_motorista_da_fila(uuid, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.rejeitar_motorista_da_fila(uuid, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.classificar_motorista_da_fila(uuid, public.approval_status, public.driver_status, text, numeric, text, text, boolean) TO authenticated, service_role;

COMMIT;
