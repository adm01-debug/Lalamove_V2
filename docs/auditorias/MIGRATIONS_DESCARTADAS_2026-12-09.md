# Migrations descartadas por PRs fechadas — triagem e aplicação (2026-12-09)

Origem: PR #849 (`claude/fix-migrations-descartadas-261209-1930`), que recuperou
quatro migrations que tinham sido escritas por agentes anteriores e ficaram fora
da `main` quando as PRs delas foram fechadas.

Esta branch consolida a triagem. Três foram para produção; uma foi aposentada.

| Migration | Destino | Por quê |
| --- | --- | --- |
| `20261129170000_job_queue_leitura_manager.sql` | aplicada | A rota `/job-queue` exige `manager` (`src/App.tsx`), mas a única policy de SELECT era `Admins view jobs`. Manager abria a tela e via lista vazia — indistinguível de "fila saudável", que é exatamente o que a tela existe para evitar. |
| `20261201160000_driver_approval_queue_single_pending.sql` | aplicada | `evaluate-driver` insere uma linha PENDING por evento, e a tabela só tinha a PK. Trocar de motorista enchia a fila de cópias do mesmo par e o contador de pendências mentia. Índice único parcial em `(driver_id, order_id) WHERE status='PENDING'`; histórico e "desfazer" continuam livres. |
| `20261201170000_order_approach_range_check.sql` | aplicada | `geo_evaluate_tracking` compara a distância com `approach_radius_m`; negativo nunca satisfaz a comparação (aviso "motorista chegando" morre calado), valor enorme dispara para a cidade toda. Faixa igual à da edge: 50..5000 m e 1..60 min. |
| `20261207120000_mfa_auditoria_corrigida.sql` | aposentada | O código da `main` não chama a RPC que ela criaria: quem grava a trilha é a edge `mfa-session-log` (`src/hooks/useMFA.ts:33`), e o shape da tabela já foi corrigido por `20261212090000_fix_mfa_sessions_contrato.sql`. Aplicá-la exigiria `DROP FUNCTION public.log_mfa_session()` em produção para recriar uma função que ninguém chama. Arquivo preservado em `_superseded/`. |

## Conferências feitas em produção antes de aplicar

- `order_approach_range_check`: 50 pedidos, **0** com `approach_radius_m` preenchido,
  **0** fora da faixa — nenhuma linha seria rejeitada pela constraint.
- `driver_approval_queue_single_pending`: **0** grupos duplicados com
  `status='PENDING'` — o índice único pôde ser criado sem intervenção.
- `job_queue`: policies existentes eram `Admins view jobs` (SELECT) e
  `Service role full access` (ALL); a nova policy é aditiva.
- `mfa_sessions` já tinha `aal_level`, `factor_id` nullable e `expires_at` com
  default — as três alterações de coluna da migration do MFA eram no-op.
- `log_mfa_session` em produção: `RETURNS trigger`, **0 triggers** apontando para
  ela, sem dependentes.

## Verificação após aplicar

- `pg_indexes`: `uq_driver_approval_queue_pendente` existe com o predicado
  `WHERE status = 'PENDING'`.
- `pg_constraint`: `chk_order_approach_radius` (50..5000) e `chk_order_approach_eta`
  (1..60) presentes.
- `pg_policies`: `Managers and admins view jobs` presente em `job_queue`.
- `supabase_migrations.schema_migrations`: as três versões registradas.
- `supabase/migrations-ledger.txt` atualizado com as três versões.
