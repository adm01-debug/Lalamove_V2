-- Etapa 260 (B-040): apagar um usuario que ja agiu no sistema nao deve falhar.
--
-- Cinco colunas de autoria apontavam para auth.users sem clausula ON DELETE, o
-- que o Postgres traduz como NO ACTION: a exclusao do usuario e recusada
-- enquanto houver referencia, e a conta de quem saiu da empresa fica
-- indeletavel pelo painel (erro 23503).
--
-- Contrato: SET NULL, nao CASCADE. Essas colunas registram quem fez o que
-- (quem mudou a configuracao de mapa, quem enfileirou o job, quem registrou o
-- webhook); apagar o usuario deve anonimizar a autoria, nunca apagar o
-- registro. E o mesmo padrao ja usado em canceled_by / changed_by /
-- reviewed_by no repo.
--
-- Levantado no banco de producao antes de escrever:
--   select conname, confdeltype from pg_constraint
--   where confrelid = 'auth.users'::regclass and contype = 'f';
-- Resultado: 8 colunas em NO ACTION -> apenas estas 5 sao coluna de autoria
-- (auditoria/operacao). As outras ja estavam em SET NULL. Ficam de fora, por
-- serem CASCADE de proposito: contacts.owner_id, identities.user_id,
-- map_settings_overrides.user_id, mfa_*, oauth_*, one_time_tokens, sessions,
-- report_presets, user_passkeys e webauthn_* — dado que pertence ao usuario.
--
-- As cinco colunas sao nullable em producao, entao SET NULL nao viola NOT NULL.

BEGIN;

-- geo_budget.updated_by
ALTER TABLE public.geo_budget
  DROP CONSTRAINT IF EXISTS geo_budget_updated_by_fkey;
ALTER TABLE public.geo_budget
  ADD CONSTRAINT geo_budget_updated_by_fkey
  FOREIGN KEY (updated_by) REFERENCES auth.users(id) ON DELETE SET NULL;

-- geo_defaults.updated_by
ALTER TABLE public.geo_defaults
  DROP CONSTRAINT IF EXISTS geo_defaults_updated_by_fkey;
ALTER TABLE public.geo_defaults
  ADD CONSTRAINT geo_defaults_updated_by_fkey
  FOREIGN KEY (updated_by) REFERENCES auth.users(id) ON DELETE SET NULL;

-- geo_settings.updated_by
ALTER TABLE public.geo_settings
  DROP CONSTRAINT IF EXISTS geo_settings_updated_by_fkey;
ALTER TABLE public.geo_settings
  ADD CONSTRAINT geo_settings_updated_by_fkey
  FOREIGN KEY (updated_by) REFERENCES auth.users(id) ON DELETE SET NULL;

-- job_queue.created_by
ALTER TABLE public.job_queue
  DROP CONSTRAINT IF EXISTS job_queue_created_by_fkey;
ALTER TABLE public.job_queue
  ADD CONSTRAINT job_queue_created_by_fkey
  FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;

-- lalamove_webhook_config.registered_by
ALTER TABLE public.lalamove_webhook_config
  DROP CONSTRAINT IF EXISTS lalamove_webhook_config_registered_by_fkey;
ALTER TABLE public.lalamove_webhook_config
  ADD CONSTRAINT lalamove_webhook_config_registered_by_fkey
  FOREIGN KEY (registered_by) REFERENCES auth.users(id) ON DELETE SET NULL;

COMMIT;

-- Reverter (rodar manualmente se precisar voltar):
-- para cada uma das cinco, DROP CONSTRAINT e ADD CONSTRAINT ... FOREIGN KEY (col)
-- REFERENCES auth.users(id);   -- sem ON DELETE, voltando ao NO ACTION