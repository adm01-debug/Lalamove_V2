-- Etapa 122 / achado M-043: aprovacao de motorista nao registra quem aprovou e e feita
-- em dois updates independentes (driver_approval_queue e depois drivers). Se a segunda
-- escrita falha, a fila fica APPROVED e o motorista continua PENDING_APPROVAL: o pedido
-- trava e ninguem sabe quem liberou o motorista.
--
-- Fix: uma unica funcao SECURITY DEFINER faz as duas escritas na mesma transacao e grava
-- reviewed_by = auth.uid() (autor confiavel, escolhido pelo servidor e nao pelo cliente).
-- A guarda de concorrencia da etapa 094 continua valendo: a fila so muda se ainda estiver
-- PENDING (ou no status informado, no caso do desfazer), e o motorista so muda se estiver
-- no status esperado.

CREATE OR REPLACE FUNCTION public.decide_driver_approval(
  _approval_id uuid,
  _decision text,
  _driver_status text,
  _notes text DEFAULT NULL,
  _driver_patch jsonb DEFAULT '{}'::jsonb,
  _expected_queue_status text DEFAULT 'PENDING',
  _expected_driver_status text DEFAULT 'PENDING_APPROVAL'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_driver_id uuid;
  v_queue_rows int;
  v_driver_rows int;
BEGIN
  IF _decision NOT IN ('APPROVE', 'REJECT', 'UNDO') THEN
    RAISE EXCEPTION 'decisao invalida: %', _decision USING ERRCODE = '22023';
  END IF;

  IF _decision <> 'UNDO' AND NOT (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')) THEN
    RAISE EXCEPTION 'sem permissao para decidir aprovacao' USING ERRCODE = '42501';
  END IF;

  IF _decision = 'UNDO' THEN
    UPDATE public.driver_approval_queue
       SET status = 'PENDING',
           reviewed_at = NULL,
           reviewed_by = NULL,
           decision_notes = NULL
     WHERE id = _approval_id
       AND status = _expected_queue_status
    RETURNING driver_id INTO v_driver_id;
  ELSE
    UPDATE public.driver_approval_queue
       SET status = CASE WHEN _decision = 'APPROVE' THEN 'APPROVED' ELSE 'REJECTED' END,
           reviewed_at = now(),
           reviewed_by = auth.uid(),
           decision_notes = COALESCE(NULLIF(_notes, ''), 'Decidido manualmente')
     WHERE id = _approval_id
       AND status = _expected_queue_status
    RETURNING driver_id INTO v_driver_id;
  END IF;

  GET DIAGNOSTICS v_queue_rows = ROW_COUNT;
  -- ALREADY_DECIDED: outro gestor decidiu primeiro, ou o status nao e mais o esperado.
  IF v_queue_rows = 0 THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'ALREADY_DECIDED');
  END IF;

  UPDATE public.drivers
     SET status = _driver_status,
         whitelisted = COALESCE((_driver_patch->>'whitelisted')::boolean, whitelisted),
         blacklisted = COALESCE((_driver_patch->>'blacklisted')::boolean, blacklisted),
         risk_level = COALESCE(_driver_patch->>'risk_level', risk_level),
         risk_score = COALESCE((_driver_patch->>'risk_score')::int, risk_score),
         blacklist_reason = COALESCE(_driver_patch->>'blacklist_reason', blacklist_reason)
   WHERE id = v_driver_id
     AND status = _expected_driver_status;

  GET DIAGNOSTICS v_driver_rows = ROW_COUNT;

  -- Motorista em estado inesperado (bloqueado/blacklist enquanto esperava na fila):
  -- desfaz a decisao da fila para nao deixar fila e cadastro divergentes.
  IF v_driver_rows = 0 AND _decision <> 'UNDO' THEN
    RAISE EXCEPTION 'motorista % nao esta em % (estado mudou durante a aprovacao)', v_driver_id, _expected_driver_status
      USING ERRCODE = '40001';
  END IF;

  RETURN jsonb_build_object('ok', true, 'driver_id', v_driver_id, 'queue_rows', v_queue_rows, 'driver_rows', v_driver_rows);
END;
$$;

REVOKE ALL ON FUNCTION public.decide_driver_approval(uuid, text, text, text, jsonb, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.decide_driver_approval(uuid, text, text, text, jsonb, text, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.decide_driver_approval(uuid, text, text, text, jsonb, text, text) TO authenticated;

COMMENT ON FUNCTION public.decide_driver_approval(uuid, text, text, text, jsonb, text, text) IS
  'Decide uma solicitacao da fila de aprovacao e aplica o status no motorista na mesma transacao, gravando reviewed_by = auth.uid(). Retorna {ok:false,reason:ALREADY_DECIDED} quando a solicitacao ja foi decidida.';