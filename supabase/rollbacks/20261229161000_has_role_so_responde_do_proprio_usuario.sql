-- Rollback de 20261229161000_has_role_so_responde_do_proprio_usuario.sql (item 860).
--
-- ATENCAO: o estado anterior e o FURO (has_role respondia sobre o papel de
-- qualquer usuario). Este rollback existe apenas para destravar a fila caso a
-- migration precise sair; desfazer ele reabre a leitura de papeis alheios.

BEGIN;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1
      FROM public.user_roles
     WHERE user_id = _user_id
       AND role = _role
       AND is_active = true
       AND (expires_at IS NULL OR expires_at > now())
  )
$function$;

COMMIT;