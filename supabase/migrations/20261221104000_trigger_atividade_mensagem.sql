-- Etapa 118: gancho unico no ledger para o Bitrix24.
--
-- O ledger `notification_messages` e escrito por quatro caminhos (send-notification,
-- zapp-callback, sms-callback e o job de fallback). Colocar o enfileiramento no
-- banco cobre os quatro de uma vez; repetir a chamada em cada edge garantiria que
-- o proximo caminho novo esquecesse de novo.
--
-- Regras:
--   * `queued` (transitorio) e `suppressed` (sombra: nada foi enviado) ficam fora;
--   * `sent`/`delivered`/`read` viram atividade — a mensagem chegou;
--   * `failed`/`uncertain`/`expired` TAMBEM viram atividade — e justamente quando
--     o motorista nao recebeu que o card precisa mostrar (assunto com selo de falha);
--   * o mesmo id de mensagem gera no maximo uma atividade (dedup_key + o indice
--     unico em bitrix24_activities.notification_message_id);
--   * falha ao enfileirar NUNCA derruba a gravacao do ledger. O webhook do
--     provedor receberia 500 e o provedor reenviaria o evento; a mensagem ja
--     aconteceu. Mesmo criterio do fallback de SMS (notify-driver.ts:313-333):
--     registra e segue.

CREATE OR REPLACE FUNCTION public.enfileirar_atividade_bitrix24()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  -- Estados em que a mensagem ja aconteceu (ou comprovadamente nao chegou) e o
  -- card precisa refletir o fato.
  v_notificavel CONSTANT text[] := ARRAY['sent', 'delivered', 'read', 'failed', 'uncertain', 'expired'];
  -- Progresso de entrega dentro do caminho feliz. `sent -> delivered -> read`
  -- e o mesmo fato visto de novo: nao gera atividade extra.
  v_parte_final CONSTANT text[] := ARRAY['sent', 'delivered', 'read'];
BEGIN
  IF NEW.order_id IS NULL THEN
    RETURN NEW;
  END IF;

  IF NOT (NEW.direction = 'inbound' OR NEW.status = ANY (v_notificavel)) THEN
    RETURN NEW;
  END IF;

  -- `OLD` so existe em UPDATE: o IF aninhado evita tocar o record no INSERT.
  IF TG_OP = 'UPDATE' THEN
    IF OLD.status = ANY (v_parte_final) AND NEW.status = ANY (v_parte_final) THEN
      RETURN NEW;
    END IF;
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.bitrix24_activities a
     WHERE a.notification_message_id = NEW.id
  ) THEN
    RETURN NEW;
  END IF;

  BEGIN
    PERFORM public.add_job(
      p_type         => 'bitrix_activity',
      p_payload      => jsonb_build_object('orderId', NEW.order_id, 'messageId', NEW.id),
      -- 4: abaixo de notificacao (3), acima das rotinas geo (2). Mensagem ao
      -- motorista vale mais que recalculo de ETA, menos que entrega de alerta.
      p_priority     => 4,
      p_max_attempts => 3,
      p_dedup_key    => 'bitrix_activity:' || NEW.id::text
    );
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'etapa 118: falha ao enfileirar bitrix_activity para mensagem %: %', NEW.id, SQLERRM;
  END;

  RETURN NEW;
END;
$function$;

COMMENT ON FUNCTION public.enfileirar_atividade_bitrix24() IS
  'Etapa 118 do plano de mensageria: mensagem do ledger -> job bitrix_activity (comentario na timeline do card do SPA 1690).';

DROP TRIGGER IF EXISTS trg_bitrix_activity_mensagem ON public.notification_messages;
CREATE TRIGGER trg_bitrix_activity_mensagem
  AFTER INSERT OR UPDATE OF status ON public.notification_messages
  FOR EACH ROW EXECUTE FUNCTION public.enfileirar_atividade_bitrix24();