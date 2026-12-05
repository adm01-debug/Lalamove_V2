-- Etapa 097 (M-018): num banco construido do zero, `20251226000002_create_audit_log`
-- cria primeiro a FK de `audit_log.user_id` SEM `ON DELETE SET NULL`, e a
-- restauracao posterior (`20261121192500_restore_audit_log`) usa
-- `CREATE TABLE IF NOT EXISTS` — ou seja, a definicao antiga vence e a nova e
-- ignorada por completo. Resultado: teste e producao com constraints diferentes.
-- (Producao ja esta correta: confdeltype = 'n'.)
--
-- Padrao de normalizacao de `20261122120200_job_queue_system.sql:43-56`: DROP
-- CONSTRAINT IF EXISTS + ADD CONSTRAINT com a definicao canonica. Idempotente,
-- entao pode rodar em producao sem efeito.

BEGIN;

ALTER TABLE public.audit_log
  DROP CONSTRAINT IF EXISTS audit_log_user_id_fkey;

ALTER TABLE public.audit_log
  ADD CONSTRAINT audit_log_user_id_fkey
  FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL;

-- A restauracao trocou as policies por DROP + CREATE; num banco do zero as duas
-- definicoes convivem porque `20251226000002` cria com `CREATE POLICY` sem guarda
-- e `20261121192500` faz `DROP POLICY IF EXISTS` antes. Nada a fazer alem de
-- garantir que a policy de select continue unica (o DROP da restauracao cobre).

-- `cache_refresh_log`: a definicao antiga que trazia `unique_running_refresh`
-- nao existe mais no repo (o unico CREATE TABLE e o da restauracao, que ja nasce
-- com o indice parcial). A normalizacao fica aqui mesmo assim para bancos que já
-- tenham rodado a versao antiga do arquivo.
ALTER TABLE public.cache_refresh_log
  DROP CONSTRAINT IF EXISTS unique_running_refresh;

COMMIT;