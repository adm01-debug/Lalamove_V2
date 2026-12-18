-- G-10 — a RLS de `region_cache` era mais aberta que o uso real.
--
-- Producao (conferido em 17/12 via information_schema.role_table_grants):
-- `authenticated` tinha SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES e
-- TRIGGER. A tela so faz duas coisas: le (useRegionResolver.readBackendCache)
-- e insere com `ignoreDuplicates` (writeBackendCache) — nunca atualiza nem
-- apaga. A limpeza e feita por `cleanup_old_region_cache`, SECURITY DEFINER
-- restrita a service_role (20260713110319).
--
-- Com UPDATE/DELETE/TRUNCATE na mao, qualquer conta logada podia apagar o
-- cache compartilhado de regioes ou forjar coordenada -> regiao para os demais
-- usuarios.
--
-- Os outros itens do G-10 ja estavam fechados antes desta migration:
--   auth_logs       -> 20270109130000 removeu o INSERT do navegador
--   rate_limit_logs -> 20261230130000 removeu o INSERT do navegador
--   tracking_events -> producao so tem a policy de SELECT de papeis
--                      operacionais; sem policy de escrita, a RLS ja bloqueia
--   system_logs     -> nao existe em producao

BEGIN;

REVOKE UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER
  ON public.region_cache FROM authenticated, anon;
REVOKE ALL ON public.region_cache FROM PUBLIC;
GRANT SELECT, INSERT ON public.region_cache TO authenticated;

COMMIT;
