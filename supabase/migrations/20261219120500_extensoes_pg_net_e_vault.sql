-- ============================================================================
-- Item 800 (C-banco 9.1) — pg_net e vault declarados nas migrations
--
-- `public.invoke_edge` usa `net.http_post` (extensao pg_net) e as migrations de
-- cron leem `vault.decrypted_secrets` (extensao supabase_vault). As duas vem
-- instaladas no Supabase Cloud, mas nenhuma migration as declara: montar o
-- banco num Postgres puro (replay, teste local) quebra ao chegar nessas
-- funcoes.
--
-- Correcao: declara as duas extensoes com CREATE EXTENSION IF NOT EXISTS, mas
-- so quando o pacote esta disponivel no servidor (pg_available_extensions). No
-- Supabase Cloud, onde ja existem, vira no-op; num Postgres sem o pacote o
-- replay segue adiante em vez de abortar nesta migration.
-- ============================================================================

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_available_extensions WHERE name = 'pg_net') THEN
    EXECUTE 'CREATE EXTENSION IF NOT EXISTS pg_net';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_available_extensions WHERE name = 'supabase_vault') THEN
    EXECUTE 'CREATE EXTENSION IF NOT EXISTS supabase_vault';
  END IF;
END
$$;
