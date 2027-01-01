#!/bin/bash
cd /home/joaquim_ataides/projetos/_worktrees/Lalamove_V2/feat-teto-corrida-01011845
export PATH="$HOME/.local/bin:$PATH"
bash supabase/tests/01_functions.sql >/dev/null 2>&1
# reaproveita o harness mas para depois do setup, roda um probe
{ cat supabase/tests/teto_de_corrida.setup.sql
  cat supabase/migrations/20270110190000_teto_de_corrida_e_aprovacao_por_valor.sql
  echo "\\connect :DBNAME"
} > /tmp/e407_setup.sql
docker exec -i $(docker ps --format '{{.Names}}' | head -50 | while read n; do docker inspect -f '{{.Config.Labels.com.docker.compose.project}}' $n 2>/dev/null; done >/dev/null; echo "") true
psql "postgresql://postgres@localhost:56041/postgres" -c 'select 1' 2>/dev/null || echo "sem pg vivo (esperado)"
