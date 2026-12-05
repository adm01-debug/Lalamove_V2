-- Etapa 122 (M-043): a decisao de aprovacao de motorista era feita em DOIS updates
-- independentes do browser (driver_approval_queue e depois drivers) e nao gravava
-- quem decidiu. Se o segundo update falhasse, a fila dizia "aprovado" e o motorista
-- continuava PENDING_APPROVAL -- o pedido ficava travado sem ninguem perceber.
-- `reviewed_by` existe na tabela desde 20251224143803 e a UI ja o le, mas nenhum
-- caminho de escrita o preenchia.
--
-- Correcao: uma funcao por decisao, SECURITY DEFINER, com as duas escritas na mesma
-- transacao. O autor vem de auth.uid() DENTRO do banco -- nao e um campo que o
-- browser escolhe -- e a decisao continua condicional ao estado que a tela viu
-- (`.eq('status','PENDING')` virou o predicado do UPDATE), preservando a protecao
-- da etapa 094 contra duas abas decidindo o mesmo motorista.
--
-- Contrato de retorno:
--   TRUE  = decisao aplicada agora (fila + motorista mudaram juntos)
--   FALSE = a solicitacao nao estava mais PENDING (outro gestor decidiu primeiro)
--           ou o motorista nao estava mais PENDING_APPROVAL (foi bloqueado
--           enquanto esperava); nada foi gravado, porque a funcao roda numa
--           transacao so.
--
-- Reverter:
--   DROP FUNCTION IF EXISTS public.aprovar_motorista_da_fila(uuid, text);
--   DROP FUNCTION IF EXISTS public.rejeitar_motorista_da_fila(uuid, text);
--   DROP FUNCTION IF EXISTS public.classificar_motorista_da_fila(uuid, text, text, text, numeric, text, text, boolean);
--   (o front volta a fazer os dois updates pelo browser)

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
    -- Motorista mudou de estado enquanto a solicitacao esperava: desfaz a fila
    -- para nao deixar "aprovado" apontando para quem nao foi aprovado.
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

-- Whitelist e blacklist: mesma transacao, mas o motorista recebe o status e os
-- campos de risco de uma vez. `p_risk_score` e numeric para casar com
-- drivers.risk_score sem cast no chamador.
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