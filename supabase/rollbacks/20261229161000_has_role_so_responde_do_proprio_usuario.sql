-- Rollback de 20261229161000_has_role_so_responde_do_proprio_usuario.sql (item 860).
--
-- ATENCAO: o estado anterior e o FURO (has_role respondia sobre o papel de
-- qualquer usuario). Este rollback existe apenas para destravar a fila caso a
-- migration precise sair; desfazer ele reabre a leitura de papeis alheios.
--
-- Reproduz o corpo que esta em producao hoje (20260712210653): `is_active = true`
-- sem coalesce e a amarra `auth.uid() = _user_id` nas duas funcoes. Voltar a um
-- corpo sem a amarra nao e "o estado anterior", e abrir o furo de proposito.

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
       AND auth.uid() = _user_id
  )
$function$;

CREATE OR REPLACE FUNCTION public.has_permission(_user_id uuid, _permission_name text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1
      FROM public.user_roles ur
      JOIN public.role_permissions rp ON ur.role = rp.role
      JOIN public.permissions p ON rp.permission_id = p.id
     WHERE ur.user_id = _user_id
       AND ur.is_active = true
       AND (ur.expires_at IS NULL OR ur.expires_at > now())
       AND p.name = _permission_name
       AND auth.uid() = _user_id
  )
$function$;

-- Mesmos grants de producao.
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, app_role) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.has_permission(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, app_role) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.has_permission(uuid, text) TO authenticated, service_role;

COMMIT;
