-- Stub minimo do ambiente Supabase para o restore drill (SC-16).
--
-- Um dump de `public` referencia objetos que NAO vivem em `public`: as FKs para
-- `auth.users` e as policies/triggers que chamam `auth.uid()`, `auth.jwt()` e
-- `auth.role()`. Num Postgres limpo, sem estes objetos, o restore aborta antes
-- de chegar nos dados e o drill nao prova nada.
--
-- Isto NAO e o schema real do Supabase: e o minimo para o dump carregar. Um
-- restore de verdade acontece no Supabase (ver docs/BACKUP_E_RESTORE.md).

create schema if not exists auth;

create table if not exists auth.users (
  id uuid primary key,
  email text
);

create or replace function auth.uid() returns uuid
  language sql stable as $$ select null::uuid $$;

create or replace function auth.jwt() returns jsonb
  language sql stable as $$ select '{}'::jsonb $$;

create or replace function auth.role() returns text
  language sql stable as $$ select 'authenticated'::text $$;

grant usage on schema auth to public;

-- O dump cobre so `public`: nenhum `auth.users` vem junto. As FKs de `contacts`
-- e `user_preferences` apontam para ids que existem em producao e nao no stub
-- vazio, e o restore acusava violacao de FK em dados validos. Tolerar esses dois
-- casos e o que separa "backup que restaura" de "backup que so existe".
alter table public.contacts
  drop constraint if exists contacts_owner_id_fkey;
alter table public.user_preferences
  drop constraint if exists user_preferences_user_id_fkey;
