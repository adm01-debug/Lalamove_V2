#!/bin/bash
set -u
cd /home/joaquim_ataides/projetos/_worktrees/Lalamove_V2/feat-teto-corrida-01011845
C=pg_e407_dbg2
docker rm -f $C >/dev/null 2>&1
docker run -d --rm --name $C -e POSTGRES_PASSWORD=x -p 56045:5432 postgres:16-alpine >/dev/null
for i in $(seq 1 40); do docker exec $C pg_isready -U postgres -q 2>/dev/null && break; sleep 1; done
export PGPASSWORD=x
{ cat supabase/tests/teto_de_corrida.setup.sql
  cat supabase/migrations/20270110190000_teto_de_corrida_e_aprovacao_por_valor.sql
  printf '\\connect :DBNAME\n'
} | psql -h localhost -p 56045 -U postgres -v DBNAME=postgres -q -v ON_ERROR_STOP=0 2>&1 | grep -v NOTICE | head -12
echo "=== probe"
psql -h localhost -p 56045 -U postgres -d lalamove_teto_corrida -q -c "select count(*) from corrida_grandesp" 2>&1 | head -3
psql -h localhost -p 56045 -U postgres -d lalamove_teto_corrida -v ON_ERROR_STOP=0 <<'SQL'
set role service_role;
select public.corrida_ponto_na_grandesp('{"coordinates":{"lat":"-23.5613","lng":"-46.6558"}}'::jsonb) as dentro;
select * from public.corrida_avaliar_teto(160.00, 'k1', 'q1', '[{"coordinates":{"lat":"-23.5613","lng":"-46.6558"}}]'::jsonb, '{}'::jsonb);
SQL
docker rm -f $C >/dev/null 2>&1
