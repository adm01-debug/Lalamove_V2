-- ============================================================================
-- Devolve a `authenticated` o EXECUTE dos helpers que as policies chamam, e
-- exige segundo fator nas tabelas de seguranca.
--
-- Causa (itens 779 e 854): 20260715164406:6,8 revoga EXECUTE de has_role,
-- is_aal2, has_permission, get_user_roles, is_token_valid e use_reset_token de
-- `authenticated` — mas dezenas de policies chamam has_role/is_aal2. Em
-- producao a permissao sobreviveu (o grant antigo de 20260712210839 continua
-- la); num banco recriado do repositorio as policies estouram com 42501 e toda
-- leitura por papel falha. Esta migration alinha o repositorio a producao.
--
--   has_role(uuid, app_role)  -> devolvido a `authenticated`
--   is_aal2()                 -> devolvido a `authenticated`
--   get_user_roles(uuid)      -> continua so service_role (devolve papel de
--                                qualquer usuario; nao e usado em policy)
--   has_permission, is_token_valid, use_reset_token -> continuam service_role
--   anon continua sem nenhum deles.
--
-- MFA no banco (item 855): hoje o segundo fator so existe no front. Quem rouba
-- a senha de um admin usa a API com AAL1 e altera as mesmas tabelas. Aqui a
-- escrita nessas tabelas passa a exigir `is_aal2()`; leitura continua como
-- esta. `is_aal2()` devolve false quando nao ha sessao de MFA, entao policies
-- que ja chamam a funcao seguem iguais.
--
-- As policies novas sao estritamente aditivas: nao derrubam nenhuma das
-- existentes (inclusive a "Authenticated full access", que a migration anterior
-- deste par apaga). Quem nao cai em nenhuma delas ja e negado hoje.
--
-- Idempotente: CREATE POLICY IF NOT EXISTS (Postgres 15+, Supabase roda 15+).

BEGIN;

GRANT EXECUTE ON FUNCTION public.has_role(uuid, app_role) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_aal2() TO authenticated;

-- Garante que anon segue sem os helpers, mesmo em banco onde alguem tenha
-- concedido por engano.
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, app_role) FROM anon, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.is_aal2() FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, app_role) TO service_role;
GRANT EXECUTE ON FUNCTION public.is_aal2() TO service_role;

-- 1) Configuracoes de seguranca: escrita administrativa exige aal2.
DROP POLICY IF EXISTS "MFA obrigatoria para escrever ip_whitelist" ON public.ip_whitelist;
CREATE POLICY "MFA obrigatoria para escrever ip_whitelist" ON public.ip_whitelist
  FOR ALL TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    AND public.is_aal2()
  )
  WITH CHECK (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    AND public.is_aal2()
  );

DROP POLICY IF EXISTS "MFA obrigatoria para escrever permissions" ON public.permissions;
CREATE POLICY "MFA obrigatoria para escrever permissions" ON public.permissions
  FOR ALL TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    AND public.is_aal2()
  )
  WITH CHECK (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    AND public.is_aal2()
  );

DROP POLICY IF EXISTS "MFA obrigatoria para escrever role_permissions" ON public.role_permissions;
CREATE POLICY "MFA obrigatoria para escrever role_permissions" ON public.role_permissions
  FOR ALL TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    AND public.is_aal2()
  )
  WITH CHECK (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    AND public.is_aal2()
  );

-- 2) Pedidos de reset de senha: gerente nao precisa ver a fila (ela serve a
--    quem reseta), e escrita exige aal2. Leitura fica so admin com MFA.
DROP POLICY IF EXISTS "MFA obrigatoria para ler pedidos de reset" ON public.password_reset_requests;
CREATE POLICY "MFA obrigatoria para ler pedidos de reset" ON public.password_reset_requests
  FOR SELECT TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    AND public.is_aal2()
  );

DROP POLICY IF EXISTS "MFA obrigatoria para escrever pedidos de reset" ON public.password_reset_requests;
CREATE POLICY "MFA obrigatoria para escrever pedidos de reset" ON public.password_reset_requests
  FOR ALL TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    AND public.is_aal2()
  )
  WITH CHECK (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    AND public.is_aal2()
  );

COMMIT;
