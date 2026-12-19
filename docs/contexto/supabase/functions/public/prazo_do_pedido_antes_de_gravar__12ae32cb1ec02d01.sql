CREATE OR REPLACE FUNCTION public.prazo_do_pedido_antes_de_gravar()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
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
$function$
