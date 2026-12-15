-- ============================================================================
-- Fecha a policy "Authenticated full access" que a 20260828000003 recriou.
--
-- 20260828000003_comprehensive_rls_fix.sql:66-78 roda um DO sobre 13 tabelas e,
-- para as que existem, faz DROP + CREATE POLICY "Authenticated full access <t>"
-- FOR ALL TO authenticated USING (true) WITH CHECK (true). Como a rodada daquela
-- migration voltou a acontecer do zero (#758), ela e reaplicada depois de cada
-- migration que tentou fechar essas tabelas — e reabre o que ja estava fechado:
--
--   * 20261126190000 fechou audit_log (leitura admin/manager, insert no proprio
--     nome); a policy ALL USING(true) dispensa as duas condicoes.
--   * 20261129170000 abriu job_queue so para admin/manager; a policy ALL deixa
--     qualquer usuario logado ler e escrever a fila de jobs (que o worker executa
--     como service_role).
--
-- Esta migration roda por ultimo e derruba a policy pelas 13 tabelas daquela
-- lista. Ela nao cria policy nenhuma: cada tabela fica com as regras que as
-- migrations de 20261126+ ja escreveram. As 7 tabelas sem regra propria hoje nao
-- sao lidas por src/ (conferido por grep em 15/12/2026); RLS ligado sem policy
-- nega o cliente, o que e o comportamento desejado.
--
-- Cobertura por tabela (nomes conferidos nas migrations citadas):
--   audit_log        -> "audit_log_select" (admin/manager) e "audit_log_insert"
--                       (user_id = auth.uid()) — 20261126190000
--   job_queue        -> "Managers and admins view jobs" (admin/manager) — 20261129170000
--   webhook_events   -> "Authorized roles can view webhook events" — 20260712202552
--   risk_rules       -> "Managers/Admins can <op> risk rules" — 20260108144121
--   auth_logs        -> "Users can view own auth logs" + "Admins can view all auth logs"
--                       — 20251231115949
--   feature_flags    -> "Feature flags are viewable by authenticated users" —
--                       20260712202918 (ja e USING(true), mas so SELECT)
--   user_preferences -> "user_preferences do proprio usuario" — 20261219090000
--   cron_jobs, notification_history, notification_preferences, system_logs,
--   saved_views, dashboard_widgets -> sem consumidor em src/ (conferido por grep
--   em 15/12/2026); RLS ligado sem policy nega o cliente, que e o desejado.
--
-- Idempotente: pode rodar mais de uma vez.

BEGIN;

DO $$
DECLARE
  v_tabela TEXT;
  tabelas TEXT[] := ARRAY[
    'notification_history',
    'notification_preferences',
    'cron_jobs',
    'webhook_events',
    'risk_rules',
    'system_logs',
    'audit_log',
    'job_queue',
    'auth_logs',
    'feature_flags',
    'saved_views',
    'user_preferences',
    'dashboard_widgets'
  ];
BEGIN
  FOREACH v_tabela IN ARRAY tabelas
  LOOP
    IF EXISTS (
      SELECT 1 FROM information_schema.tables t
      WHERE t.table_schema = 'public' AND t.table_name = v_tabela
    ) THEN
      EXECUTE format(
        'DROP POLICY IF EXISTS "Authenticated full access %I" ON public.%I',
        v_tabela, v_tabela
      );
    END IF;
  END LOOP;
END $$;

-- Verificacao: falha alto e reverte se qualquer policy aberta sobrou.
DO $$
DECLARE
  v_pol TEXT;
BEGIN
  SELECT string_agg(tablename || '.' || policyname, ', ') INTO v_pol
    FROM pg_policies
   WHERE schemaname = 'public'
     AND cmd = 'ALL'
     AND roles::text[] && ARRAY['authenticated', 'anon', 'public']
     AND coalesce(qual, 'true') = 'true'
     AND coalesce(with_check, 'true') = 'true';
  IF v_pol IS NOT NULL THEN
    RAISE EXCEPTION 'policy ALL/USING(true) sobrou em: %', v_pol;
  END IF;
END $$;

COMMIT;
