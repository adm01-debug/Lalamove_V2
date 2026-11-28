-- Etapa 056 (B-002) — última policy "Public can *" (TO anon) do seed de
-- 20260828000001_seed_fix_rls.sql:111 sobreviveu à varredura de 22/11.
--
-- 20261122150000_fix_alert_configs_anon_insert.sql removeu só o INSERT dessa
-- tabela (era o vetor do incidente investigado) e 20261122150100_fix_public_
-- rls_bypass.sql varreu as outras 10 tabelas do seed — alert_configurations não
-- está na lista dele. Nenhuma migration posterior toca nessa policy.
--
-- Consequência: a configuração de destinos dos alertas (WhatsApp/Slack/e-mail)
-- continua declarada como leitura pública. Hoje o acesso é contido pelo
-- REVOKE de 20260902000000, mas basta um GRANT posterior — o repo já mostrou
-- que acontece (20261122090000:164-167) — para a configuração vazar sem
-- nenhuma mudança visível.
--
-- Leitura legítima preservada, sem alteração:
--   - 20260306010037: "Admins managers can view alert configs" (admin|manager)
--   - 20260315222201: "Viewers can view alert configs" (viewer)
--
-- Varredura junto do resto do schema, como o plano pede: o repo não deve ter
-- nenhuma outra policy concedida a `anon`.

DROP POLICY IF EXISTS "Public can view alert configs" ON public.alert_configurations;

-- Rede de segurança: derruba qualquer "Public can *" (TO anon) que tenha
-- sobrado de outro arquivo do seed, sem tocar nas policies por papel.
DO $$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT policyname, tablename
      FROM pg_policies
     WHERE schemaname = 'public'
       AND policyname LIKE 'Public can %'
       AND 'anon' = ANY(roles)
  LOOP
    EXECUTE format('DROP POLICY %I ON public.%I', r.policyname, r.tablename);
    RAISE NOTICE 'removida policy publica % em public.%', r.policyname, r.tablename;
  END LOOP;
END $$;
