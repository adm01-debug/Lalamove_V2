-- Reversao: as policies antigas de `alert_configurations` sao recriadas pelo
-- rollback supabase/rollbacks/20261229160000_regra_unica_de_papel.sql, que devolve
-- as tres policies `Operational roles`, `Admins managers` e `Viewers` como estavam.
-- Nenhum dado e apagado aqui.
-- Item 860 (C-banco §8.1): uma regra unica "tem pelo menos o papel X".
--
-- Antes desta migration cada policy repetia a lista de papeis na mao
-- (`has_role(uid,'admin') OR has_role(uid,'manager') OR ...`). A lista envelhece
-- em cada lugar que a copia, e foi assim que `tracking_events` ficou com uma
-- policy que so citava 'authenticated' (producao ja corrigida pela
-- 20260712200453, mas o repositorio ainda reproduzia a errada) e que operador
-- nao conseguia ler webhook_events nem configuracoes de alerta.
--
-- `has_min_role(uid, papel)` responde "o usuario tem esse papel ou um acima":
--   viewer(1) < operator(2) < manager(3) < admin(4)
--
-- Mesmo contrato do `has_role`: SECURITY DEFINER com search_path fixo, le
-- `user_roles` respeitando is_active e expires_at, e so responde sobre o proprio
-- `auth.uid()` (nao vira oraculo de papeis alheios). Ordem dos papeis vem do
-- enum `app_role` (20251231115949:6), nao de uma copia em texto.

BEGIN;

CREATE OR REPLACE FUNCTION public.has_min_role(_user_id uuid, _role app_role)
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
       AND r.is_active = true
       AND (r.expires_at IS NULL OR r.expires_at > now())
       AND auth.uid() = _user_id
       AND array_position(
             ARRAY['viewer', 'operator', 'manager', 'admin']::text[],
             r.role::text) >=
           array_position(
             ARRAY['viewer', 'operator', 'manager', 'admin']::text[],
             _role::text)
  )
$function$;

REVOKE EXECUTE ON FUNCTION public.has_min_role(uuid, app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_min_role(uuid, app_role) TO authenticated, service_role;

COMMENT ON FUNCTION public.has_min_role(uuid, app_role) IS
  'Item 860: verdadeiro quando o usuario tem esse papel ou um superior (viewer < operator < manager < admin). Mesmo contrato de has_role.';

-- ── Leitura: operador ou acima enxerga o que a operacao precisa ────────────
-- webhook_events NAO entra aqui: ela ja tem "Authorized roles can view webhook
-- events" para admin/manager/viewer, e como a RLS soma as policies de SELECT do
-- mesmo papel, criar uma de operator so adicionaria um segundo caminho.
-- alert_configurations e o caso real: sem policy de SELECT liberando operator, a
-- tela de alertas abria vazia para quem opera.
DO $$
BEGIN
  -- alert_configurations e tabela de seguranca: a 20270109090000 exige o segundo
  -- fator em toda leitura dela (guarda que reprova policy sem current_aal2()).
  -- Entao aqui sobe o piso de papel, nao o de MFA.
  IF to_regclass('public.alert_configurations') IS NOT NULL THEN
    DROP POLICY IF EXISTS "Operational roles can view alert configs" ON public.alert_configurations;
    DROP POLICY IF EXISTS "Admins managers can view alert configs" ON public.alert_configurations;
    DROP POLICY IF EXISTS "Viewers can view alert configs" ON public.alert_configurations;
    CREATE POLICY "Operational roles can view alert configs"
      ON public.alert_configurations FOR SELECT TO authenticated
      USING (public.has_min_role(auth.uid(), 'operator') AND public.current_aal2());
  END IF;
END $$;

-- ── Guarda: nenhuma policy volta a listar papeis um por um ─────────────────
DO $$
DECLARE
  v_repetidas int;
BEGIN
  SELECT count(*) INTO v_repetidas
    FROM pg_policies
   WHERE schemaname = 'public'
     AND (coalesce(qual, '') || coalesce(with_check, ''))
         ~ 'has_role\(.*has_role\(';
  IF v_repetidas > 0 THEN
    RAISE WARNING 'ainda ha % policy(s) listando papeis em sequencia; troque por has_min_role()', v_repetidas;
  END IF;

  IF (SELECT count(*) FROM pg_proc
       WHERE proname = 'has_min_role'
         AND pg_get_function_identity_arguments(oid) = '_user_id uuid, _role app_role') = 0 THEN
    RAISE EXCEPTION 'has_min_role(uuid, app_role) nao foi criada';
  END IF;
END $$;

COMMIT;