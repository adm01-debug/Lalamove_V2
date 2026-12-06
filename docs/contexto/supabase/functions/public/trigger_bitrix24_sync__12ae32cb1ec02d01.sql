CREATE OR REPLACE FUNCTION public.trigger_bitrix24_sync()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  sync_record    RECORD;
  v_deal_id      integer;
  v_sync_status  text;
BEGIN
  IF OLD.status IS DISTINCT FROM NEW.status THEN
    SELECT * INTO sync_record FROM bitrix24_sync WHERE order_id = NEW.id LIMIT 1;

    IF sync_record IS NOT NULL OR NEW.bitrix24_deal_id IS NOT NULL THEN
      v_deal_id := COALESCE(sync_record.deal_id, NEW.bitrix24_deal_id);
      v_sync_status := COALESCE(sync_record.sync_status, 'pending');

      INSERT INTO bitrix24_sync (order_id, deal_id, sync_status, last_synced_at)
      VALUES (NEW.id, v_deal_id, 'pending', now())
      ON CONFLICT (order_id)
      DO UPDATE SET
        sync_status = 'pending',
        last_synced_at = now();

      -- Drenagem automatica: sem isso a linha acima so seria lida quando
      -- alguem abrisse a tela e clicasse em processar a fila.
      PERFORM public.add_job(
        'bitrix_sync',
        jsonb_build_object(
          'order_id', NEW.id,
          'deal_id',  v_deal_id,
          'status',   NEW.status
        ),
        5,
        3,
        'bitrix:' || NEW.id::text || ':' || NEW.status::text
      );
    END IF;
  END IF;

  RETURN NEW;
END;
$function$
