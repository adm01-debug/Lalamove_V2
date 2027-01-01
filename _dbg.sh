#!/bin/bash
set -u
cd /home/joaquim_ataides/projetos/_worktrees/Lalamove_V2/feat-teto-corrida-01011845
C=pg_e407_dbg
docker rm -f $C >/dev/null 2>&1
docker run -d --rm --name $C -e POSTGRES_PASSWORD=x -p 56044:5432 postgres:16-alpine >/dev/null
for i in $(seq 1 40); do docker exec $C pg_isready -U postgres -q 2>/dev/null && break; sleep 1; done
psql "postgresql://postgres:x@localhost:56044/postgres" -q -v ON_ERROR_STOP=1 <<'SQL'
create extension if not exists pgcrypto;
create role anon; create role authenticated; create role service_role bypassrls;
create type public.app_role as enum ('admin','manager','operator','viewer');
SQL
cat supabase/tests/teto_de_corrida.setup.sql supabase/migrations/20270110190000_teto_de_corrida_e_aprovacao_por_valor.sql | psql "postgresql://postgres:x@localhost:56044/postgres" -q 2>&1 | head -20
psql "postgresql://postgres:x@localhost:56044/postgres" -v ON_ERROR_STOP=0 <<'SQL'
select public.corrida_ponto_na_grandesp('{"coordinates":{"lat":"-23.5613","lng":"-46.6558"}}'::jsonb) as dentro_paulista;
SQL
grep -n 'grandesp' supabase/migrations/20270110190000_teto_de_corrida_e_aprovacao_por_valor.sql | sed -n '1,3p'
psql "postgresql://postgres:x@localhost:56044/postgres" -c "select count(*) from public.corrida_grandesp" 
docker rm -f $C >/dev/null 2>&1
