-- Entrega sem prazo combinado nao tem pontualidade a medir. A versao anterior
-- gravava a data da entrega em `scheduled_at`, e o pedido contava como "no prazo".
-- Agora `scheduled_at` so guarda o agendamento real e `delay_minutes` fica NULL.
-- Nenhuma linha existente e alterada. Os gatilhos da 20270104000100 continuam.
--
-- Reverter: reaplicar a funcao da 20270104000100.
CREATE OR REPLACE FUNCTION public.prazo_do_pedido_antes_de_gravar()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_prazo timestamptz;
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.estimated_delivery := COALESCE(NEW.estimated_delivery, NEW.scheduled_at);
  ELSIF NEW.actual_delivery IS NOT DISTINCT FROM OLD.actual_delivery
    AND NEW.estimated_delivery IS NOT DISTINCT FROM OLD.estimated_delivery
    AND NEW.scheduled_at IS NOT DISTINCT FROM OLD.scheduled_at THEN
    RETURN NEW;
  END IF;

  v_prazo := COALESCE(NEW.estimated_delivery, NEW.scheduled_at);
  IF NEW.actual_delivery IS NOT NULL AND v_prazo IS NOT NULL THEN
    NEW.delay_minutes := round(EXTRACT(EPOCH FROM (NEW.actual_delivery - v_prazo)) / 60.0)::integer;
  END IF;
  RETURN NEW;
END;
$fn$;

REVOKE ALL ON FUNCTION public.prazo_do_pedido_antes_de_gravar() FROM PUBLIC, anon, authenticated;
