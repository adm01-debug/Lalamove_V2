#!/bin/bash
cd /home/joaquim_ataides/projetos/_worktrees/Lalamove_V2/feat-teto-corrida-01011845
node_modules/.bin/tsc --noEmit -p tsconfig.app.json > /tmp/tsc.out 2>&1
echo "tsc_exit=$?"
tail -20 /tmp/tsc.out
node scripts/ci/typecheck-ratchet.mjs > /tmp/ratchet.out 2>&1
echo "ratchet_exit=$?"
tail -20 /tmp/ratchet.out
