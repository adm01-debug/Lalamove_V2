#!/bin/bash
cd /home/joaquim_ataides/projetos/_worktrees/Lalamove_V2/feat-teto-corrida-01011845
export PATH="$HOME/.local/bin:$PATH"
export PG_TEST_PORT=56041
bash supabase/tests/run.sh > /tmp/e407_run.out 2>&1
echo "run_exit=$?"
tail -50 /tmp/e407_run.out
