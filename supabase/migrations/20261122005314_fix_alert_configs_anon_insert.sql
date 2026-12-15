-- SQL recuperado do ledger de producao (supabase_migrations.schema_migrations).
--
-- A versao foi aplicada direto no banco e o arquivo do repositorio ficou so com comentario.
-- Sem o SQL aqui o check-migration-drift acusa divergencia de conteudo. O texto abaixo e o
-- statement exato registrado no ledger, entao rodar de novo nao tem efeito (DROP IF EXISTS / REVOKE).

DROP POLICY IF EXISTS "Public can insert alert configs" ON public.alert_configurations;
