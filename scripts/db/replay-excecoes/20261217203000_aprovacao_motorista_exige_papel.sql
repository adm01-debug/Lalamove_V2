-- erro: policy permissiva sobrou em audit_log
-- motivo: no replay audit_log ja existe quando 20260828000003 abre "Authenticated
-- full access" nas tabelas; a limpeza (20270109100000) so vem depois do guard.
DROP POLICY IF EXISTS "Authenticated full access audit_log" ON public.audit_log;
