CREATE OR REPLACE FUNCTION public.geo_audit_config()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_changes jsonb := jsonb_build_object('before', to_jsonb(OLD), 'after', to_jsonb(NEW));
  v_chave   text  := CASE TG_TABLE_NAME
                       WHEN 'geo_settings' THEN 'function'
                       WHEN 'geo_budget'   THEN 'provider'
                     END;
BEGIN
  INSERT INTO audit_log (user_id, action, resource_type, resource_id, resource_key, changes)
  VALUES (
    auth.uid(),
    TG_OP,
    TG_TABLE_NAME,
    gen_random_uuid(),
    COALESCE(
      -- DELETE nao tem `after` (o jsonb traz `"after": null`), por isso os dois lados.
      (v_changes -> 'after')  ->> v_chave,
      (v_changes -> 'before') ->> v_chave,
      'singleton'
    ),
    v_changes
  );
  RETURN COALESCE(NEW, OLD);
END; $function$
