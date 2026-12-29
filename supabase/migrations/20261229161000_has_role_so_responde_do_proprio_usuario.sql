-- Item 860 (C-banco §8.1), segunda parte: `has_role` e `has_permission` viravam
-- um oraculo de papeis alheios.
--
-- A versao que estava em producao (20260712210653) filtra pelo papel pedido, pelo
-- is_active e pelo expires_at, mas NAO amarra a consulta ao usuario da sessao.
-- Com isso qualquer conta logada pode perguntar "o usuario X e admin?" e receber a
-- resposta, uma vez que a funcao e SECURITY DEFINER e le user_roles por fora da
-- RLS. Reproduzido em 29/dez num Postgres descartavel: usuario sem papel nenhum,
-- perguntando pelo admin de outro id, recebeu `t`.
--
-- O `has_role` do repositorio desde 20260712210653 ja tinha o `auth.uid() =
-- _user_id`; a linha do tempo (o codigo em producao) ficou para tras. Aqui as duas
-- funcoes recebem a mesma amarra do `has_min_role`, sem mudar a assinatura nem os
-- grants — so o corpo, para nao quebrar as ~200 policies que as chamam.
--
-- `is_active` entra com `coalesce(..., true)`: a coluna e nullable e um NULL
-- historico derrubaria o predito; o default da coluna ja e true. A edge
-- simulate-driver-movement/index.ts:123 usa `is_active === true`, entao aqui o
-- NULL vale ativo e la nao — por isso o coalesce fica documentado nos dois lados.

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
      FROM public.user_roles r
     WHERE r.user_id = _user_id
       AND r.role = _role
       AND coalesce(r.is_active, true) = true
       AND (r.expires_at IS NULL OR r.expires_at > now())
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
      FROM public.user_roles r
      JOIN public.role_permissions rp ON rp.role = r.role
      JOIN public.permissions p ON p.id = rp.permission_id
     WHERE r.user_id = _user_id
       AND coalesce(r.is_active, true) = true
       AND (r.expires_at IS NULL OR r.expires_at > now())
       AND p.name = _permission_name
       AND auth.uid() = _user_id
  )
$function$;

-- Mesmos grants de antes (20270110002000 devolve EXECUTE a authenticated, porque
-- as policies avaliam com o papel da sessao).
-- O grant direto do Supabase vem do default privilegios; sem o REVOKE o anon
-- continua executando estas funcoes SECURITY DEFINER.
REVOKE ALL ON FUNCTION public.has_role(uuid, app_role) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.has_permission(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, app_role) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.has_permission(uuid, text) TO authenticated, service_role;

-- Guarda: as duas precisam citar o usuario da sessao.
DO $$
DECLARE
  v_sem_amarra text;
BEGIN
  SELECT string_agg(p.proname, ', ') INTO v_sem_amarra
    FROM pg_proc p
   WHERE p.pronamespace = 'public'::regnamespace
     AND p.proname IN ('has_role', 'has_permission', 'has_min_role')
     AND p.prosrc !~ 'auth\.uid\(\)';
  IF v_sem_amarra IS NOT NULL THEN
    RAISE EXCEPTION 'funcao de papel sem amarra ao usuario da sessao: %', v_sem_amarra;
  END IF;
END $$;

COMMIT;