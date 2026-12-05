-- ============================================================================
-- Etapa 019 / A-004 — tokens da Unified API legiveis pelo navegador do admin
--
-- `lalamove_uapi_sessions` guarda access_token e refresh_token em texto puro.
-- A tabela nasceu (20260315165451...:3-28) com GRANT padrao do Supabase para
-- `authenticated` + policy FOR ALL "Admins can manage UAPI sessions", e a
-- 20260902000000_harden_revoke_anon_grants.sql so revogou de `anon`. Resultado:
-- qualquer sessao de administrador no navegador consegue
--   select access_token, refresh_token from lalamove_uapi_sessions
-- via PostgREST. RLS nao filtra coluna — quem passa na policy le o segredo.
--
-- Nenhum codigo do front le essa tabela (src/ so a cita em comentario e no
-- types.ts gerado); quem le/escreve sao as edges `lalamove-uapi` e
-- `lalamove-token-refresh`, com service_role (ignora RLS e grants de cliente).
-- Por isso o caminho seguro e fechar de vez para cliente, sem view.
--
-- Pendencia separada (fora deste escopo): criptografar os tokens em repouso —
-- hoje as edges leem as colunas em claro, mudar o formato exige migrar as duas
-- pontas ao mesmo tempo.
--
-- REVERTER: GRANT ALL ON TABLE public.lalamove_uapi_sessions TO authenticated;
--   e recriar a policy "Admins can manage UAPI sessions" FOR ALL TO authenticated
--   USING (public.has_role(auth.uid(), 'admin'::app_role)).
-- ============================================================================

REVOKE ALL ON TABLE public.lalamove_uapi_sessions FROM anon, authenticated;
REVOKE ALL ON TABLE public.lalamove_uapi_sessions FROM PUBLIC;

-- Em producao o GRANT padrao do Supabase ja deu ALL a service_role; num reset
-- local o default privilege nao roda, entao o REVOKE acima o deixaria sem
-- acesso. Conceder explicito mantem o efeito igual em producao e faz o reset
-- reproduzir o mesmo estado.
GRANT ALL ON TABLE public.lalamove_uapi_sessions TO service_role;

DROP POLICY IF EXISTS "Admins can manage UAPI sessions" ON public.lalamove_uapi_sessions;

-- RLS continua ligada e sem policy de cliente: so service_role (bypassrls) enxerga.
ALTER TABLE public.lalamove_uapi_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lalamove_uapi_sessions FORCE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies
              WHERE schemaname = 'public' AND tablename = 'lalamove_uapi_sessions') THEN
    RAISE EXCEPTION 'ainda ha policy em lalamove_uapi_sessions — token seguiria visivel para o cliente';
  END IF;
  IF has_table_privilege('authenticated', 'public.lalamove_uapi_sessions', 'SELECT')
     OR has_table_privilege('anon', 'public.lalamove_uapi_sessions', 'SELECT') THEN
    RAISE EXCEPTION 'authenticated/anon ainda com SELECT em lalamove_uapi_sessions';
  END IF;
  IF NOT has_table_privilege('service_role', 'public.lalamove_uapi_sessions', 'SELECT') THEN
    RAISE EXCEPTION 'service_role perdeu acesso — as edges lalamove-uapi/lalamove-token-refresh parariam';
  END IF;
END $$;
