-- ============================================================================
-- Item 858 / 778 — fecha duas brechas de autorizacao que sobraram.
--
-- 858: as RPCs `aprovar_motorista_da_fila`, `rejeitar_motorista_da_fila` e
-- `classificar_motorista_da_fila` (20261208090000) sao SECURITY DEFINER, tem
-- GRANT EXECUTE para `authenticated` e a unica checagem era
-- `auth.uid() IS NULL`. Qualquer usuario logado — inclusive `viewer` — aprovava,
-- rejeitava ou colocava motorista na blacklist chamando a RPC direto pelo
-- PostgREST, sem passar pela tela. A tela `/approvals` (src/App.tsx:190) exige
-- `manager`; a RPC nao exigia nada.
--
-- 778: o guard de `20261126190000` so cobria `cmd = 'INSERT'` e `cmd = 'SELECT'`.
-- Uma policy `FOR ALL` (ou UPDATE/DELETE) com `using (true)` em `authenticated`
-- passava batido. O guard novo cobre todas as operacoes.
--
-- Idempotente: `CREATE OR REPLACE` das tres funcoes.
-- ============================================================================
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
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'aprovacao exige usuario autenticado' USING ERRCODE = '42501';
  END IF;

  -- Item 858: decidir fila de motorista e privilegio de admin/manager.
  IF NOT (public.has_role(auth.uid(), 'admin'::public.app_role)
       OR public.has_role(auth.uid(), 'manager'::public.app_role)) THEN
    RAISE EXCEPTION 'aprovacao de motorista exige papel admin ou manager'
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
SET search_path = public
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
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'classificacao exige usuario autenticado' USING ERRCODE = '42501';
  END IF;

  IF NOT (public.has_role(auth.uid(), 'admin'::public.app_role)
       OR public.has_role(auth.uid(), 'manager'::public.app_role)) THEN
    RAISE EXCEPTION 'classificacao de motorista exige papel admin ou manager'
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

-- Least privilege: `CREATE OR REPLACE` nao mexe em grant, mas o guard do CI
-- cobra o REVOKE explicito em toda migration com SECURITY DEFINER. Repetir os
-- grants e idempotente.
REVOKE ALL ON FUNCTION public.aprovar_motorista_da_fila(uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.rejeitar_motorista_da_fila(uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.classificar_motorista_da_fila(uuid, public.approval_status, public.driver_status, text, numeric, text, text, boolean) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.aprovar_motorista_da_fila(uuid, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.rejeitar_motorista_da_fila(uuid, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.classificar_motorista_da_fila(uuid, public.approval_status, public.driver_status, text, numeric, text, text, boolean) TO authenticated, service_role;

-- Guard do item 778, agora para todas as operacoes. Roda depois das policies de
-- 20261126190000; falha alto e reverte a migration se sobrou furo.
DO $$
DECLARE
  v_pol text;
BEGIN
  SELECT string_agg(policyname || ' (' || cmd || ')', ', ') INTO v_pol
    FROM pg_policies
   WHERE tablename = 'audit_log'
     AND schemaname = 'public'
     AND ( roles::text[] && array['public','anon']
        -- filtro literal `true` em qualquer operacao
        OR qual = 'true'
        OR with_check = 'true'
        -- policy de leitura/visibilidade sem USING: todas as linhas passam
        OR (cmd IN ('ALL', 'SELECT', 'UPDATE', 'DELETE') AND qual IS NULL)
        -- policy de escrita sem WITH CHECK: qualquer linha entra
        OR (cmd IN ('ALL', 'INSERT', 'UPDATE') AND with_check IS NULL) );
  IF v_pol IS NOT NULL THEN
    RAISE EXCEPTION 'policy permissiva sobrou em audit_log: %', v_pol;
  END IF;
END $$;

COMMIT;
