-- `system_logs` (20251226000001) nasce com INSERT `WITH CHECK (true)` sem `TO`
-- e SELECT para qualquer logado. Em banco recriado pelas migrations, qualquer
-- conta forja linha de log e le o `metadata`/`user_id` dos outros.
--
-- Em producao a tabela nao existe (inventario/estado/banco.json de 22/12;
-- decisao em docs/MIGRATION_RECONCILIATION_2026-11.md: nao recriar), entao aqui
-- este arquivo nao faz nada.
--
-- Nenhum codigo de src/ ou supabase/functions/ le ou grava a tabela. Gravacao
-- fica so com service_role (nao passa por RLS); leitura, so admin.

-- Reversao: recriar as policies "system_logs_insert" e "system_logs_select" e os
-- GRANTs como estao em 20251226000001 (reabre o acesso que este arquivo fecha).

BEGIN;

DO $$
BEGIN
  IF to_regclass('public.system_logs') IS NULL THEN
    RETURN;
  END IF;

  DROP POLICY IF EXISTS "system_logs_insert" ON public.system_logs;
  DROP POLICY IF EXISTS "system_logs_select" ON public.system_logs;
  CREATE POLICY "system_logs_select" ON public.system_logs
    FOR SELECT TO authenticated
    USING (public.has_role(auth.uid(), 'admin'::public.app_role));

  REVOKE ALL ON public.system_logs FROM PUBLIC, anon, authenticated;
  GRANT SELECT ON public.system_logs TO authenticated;
END $$;

COMMIT;
