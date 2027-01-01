CREATE OR REPLACE FUNCTION public.guard_lalamove_order_archive()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_arquivando boolean := false;
BEGIN
  IF v_uid IS NULL THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NEW.archived_at IS NOT NULL OR NEW.archived_by IS NOT NULL
       OR nullif(btrim(coalesce(NEW.archive_reason, '')), '') IS NOT NULL THEN
      IF NOT (public.has_role(v_uid, 'admin'::public.app_role)
              OR public.has_role(v_uid, 'manager'::public.app_role)) THEN
        RAISE EXCEPTION 'E167: so admin ou gerencia arquiva pedido' USING ERRCODE = '42501';
      END IF;
      v_arquivando := NEW.archived_at IS NOT NULL OR NEW.archive_reason IS NOT NULL;
      IF v_arquivando THEN
        NEW.archived_by := v_uid;
        NEW.archived_at := now();
      END IF;
    ELSE
      RETURN NEW;
    END IF;
  ELSE
    IF NEW.archived_at IS NOT DISTINCT FROM OLD.archived_at
       AND NEW.archived_by IS NOT DISTINCT FROM OLD.archived_by
       AND NEW.archive_reason IS NOT DISTINCT FROM OLD.archive_reason THEN
      RETURN NEW;
    END IF;
    IF NOT (public.has_role(v_uid, 'admin'::public.app_role)
            OR public.has_role(v_uid, 'manager'::public.app_role)) THEN
      RAISE EXCEPTION 'E167: so admin ou gerencia arquiva ou desarquiva pedido' USING ERRCODE = '42501';
    END IF;
    v_arquivando := NEW.archived_at IS NOT NULL AND OLD.archived_at IS NULL;
    -- Desarquivar e limpar os tres campos de uma vez, como a tela faz; so eles voltam para vazio.
    IF NOT v_arquivando AND NOT (NEW.archived_at IS NULL AND NEW.archived_by IS NULL AND NEW.archive_reason IS NULL)
       AND (NEW.archived_at IS DISTINCT FROM OLD.archived_at
       OR NEW.archived_by IS DISTINCT FROM OLD.archived_by
       OR NEW.archive_reason IS DISTINCT FROM OLD.archive_reason) THEN
      RAISE EXCEPTION 'E167: autor, data e motivo do arquivamento nao mudam depois de arquivado; so arquivar e desarquivar' USING ERRCODE = '42501';
    END IF;
    IF v_arquivando THEN
      IF nullif(btrim(coalesce(NEW.archive_reason, '')), '') IS NULL THEN
        RAISE EXCEPTION 'E167: arquivar pedido exige motivo' USING ERRCODE = '22023';
      END IF;
      NEW.archived_by := v_uid;
      NEW.archived_at := now();
    END IF;
  END IF;

  -- Fora da sessao de usuario (cron e edge com service_role) o registro continua livre.
  RETURN NEW;
END
$function$
