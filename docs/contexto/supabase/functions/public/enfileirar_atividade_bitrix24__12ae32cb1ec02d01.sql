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
$function$
