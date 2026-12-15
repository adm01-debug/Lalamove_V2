-- Recupera um indice que existe em producao sem codigo no repositorio.
--
-- Origem: auditoria de 2026-12-15 comparando o dump real do schema public com
-- as migrations do repo. `idx_geo_blocks_active` estava no banco e nao em
-- nenhum arquivo de `supabase/migrations` nem em nenhuma das 80+ branches
-- remotas -- foi criado direto no banco (Dashboard/SQL editor) e teria sido
-- perdido no primeiro `db reset` ou ao recriar o ambiente.
--
-- Para que serve: `is_country_blocked(text)` (20251226015000_create_geo_blocks.sql:52)
-- filtra `is_blocked = true` para decidir se um pais esta bloqueado. O indice
-- e parcial justamente nesse predicado; sem ele a checagem de bloqueio faz
-- varredura sequencial numa tabela que so cresce.
--
-- Idempotente: `IF NOT EXISTS` deixa a migration segura em ambiente onde o
-- indice ja foi criado a mao.
CREATE INDEX IF NOT EXISTS idx_geo_blocks_active
  ON public.geo_blocks USING btree (is_blocked)
  WHERE is_blocked = true;
