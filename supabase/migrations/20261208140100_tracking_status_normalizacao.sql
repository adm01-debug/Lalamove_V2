-- Etapa 234 (B-034): `active_tracking.tracking_status` era texto livre, sem CHECK.
-- O escritor de encerramento gravava `'ended'` em minuscula enquanto TODO leitor
-- (job-worker, geofence, agenda de jobs, SLA) compara com `'ACTIVE'`/`'ENDED'`.
-- Uma divergencia de caixa nao dava erro: o pedido simplesmente sumia da fila de
-- atualizacao de rota e o mapa parava de andar para ele.
--
-- Parte 1 de 2: normaliza os dados que ja existem e troca os DOIS literais do
-- escritor no mesmo arquivo (o `SET` e o filtro `<> 'ended'` da clausula WHERE) —
-- se so o SET virar 'ENDED', a funcao reescreve linha ja encerrada a cada
-- chamada, inflando o ROW_COUNT e o last_updated.
-- Parte 2 (CHECK) vive em 20261208140200_tracking_status_check.sql, porque
-- `VALIDATE CONSTRAINT` varre a tabela e nao deve dividir transacao com o UPDATE.

BEGIN;

UPDATE public.active_tracking
   SET tracking_status = upper(tracking_status)
 WHERE tracking_status IS NOT NULL
   AND tracking_status <> upper(tracking_status);

-- O indice parcial depende do literal exato: 'active' em minuscula saia dele e o
-- agendador deixava de ver o rastreamento.
DROP INDEX IF EXISTS public.idx_tracking_status_active;
CREATE INDEX IF NOT EXISTS idx_tracking_status_active
  ON public.active_tracking (tracking_status)
  WHERE tracking_status = 'ACTIVE';

-- Escritor unico do status final: passa a usar a caixa canonica. Corpo identico
-- ao de 20261123200000:83-113, so com 'ENDED' em vez de 'ended'.
CREATE OR REPLACE FUNCTION public.end_order_tracking(
  p_order_id uuid,
  p_reason text DEFAULT 'order_closed'
)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_ended integer := 0;
  v_cancelled integer := 0;
BEGIN
  IF p_order_id IS NULL THEN RETURN 0; END IF;

  UPDATE active_tracking
     SET tracking_status = 'ENDED',
         tracking_ended_at = COALESCE(tracking_ended_at, now()),
         last_updated = now()
   WHERE order_id = p_order_id
     AND COALESCE(tracking_status, 'ACTIVE') <> 'ENDED';
  GET DIAGNOSTICS v_ended = ROW_COUNT;

  -- Eventos que ficaram esperando a janela de horario nunca devem sair depois
  -- que o pedido acabou.
  UPDATE order_geo_events
     SET notification_status = 'skipped'
   WHERE order_id = p_order_id
     AND notification_status = 'deferred';
  GET DIAGNOSTICS v_cancelled = ROW_COUNT;

  IF v_ended > 0 OR v_cancelled > 0 THEN
    RAISE LOG 'end_order_tracking(%): % tracking(s) encerrado(s), % evento(s) cancelado(s) [%]',
      p_order_id, v_ended, v_cancelled, p_reason;
  END IF;
  RETURN v_ended;
END; $$;

COMMIT;