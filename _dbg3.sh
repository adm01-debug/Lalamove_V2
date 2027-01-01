#!/bin/bash
set -u
cd /home/joaquim_ataides/projetos/_worktrees/Lalamove_V2/feat-teto-corrida-01011845
C=pg_e407_dbg3
docker rm -f $C >/dev/null 2>&1
docker run -d --rm --name $C -e POSTGRES_PASSWORD=x -p 56046:5432 postgres:16-alpine >/dev/null
for i in $(seq 1 40); do docker exec $C pg_isready -U postgres -q 2>/dev/null && break; sleep 1; done
export PGPASSWORD=x
{ cat supabase/tests/teto_de_corrida.setup.sql
  cat supabase/migrations/20270110190000_teto_de_corrida_e_aprovacao_por_valor.sql
  printf '\\connect :DBNAME\n'
} | psql -h localhost -p 56046 -U postgres -v DBNAME=postgres -q -v ON_ERROR_STOP=1 >/dev/null 2>&1
echo "=== teste com -f -"
psql -h localhost -p 56046 -U postgres -d lalamove_teto_corrida -v ON_ERROR_STOP=0 -v RUN_TX=1 -f - < supabase/tests/teto_de_corrida.test.sql 2>&1 | tail -20
docker rm -f $C >/dev/null 2>&1
