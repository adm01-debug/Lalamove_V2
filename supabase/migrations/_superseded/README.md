# `_superseded/` — migrations aposentadas

Arquivos aqui **não** entram na cadeia de `supabase start` / `supabase db reset`
nem no `scripts/db-audit/check-migration-drift.mjs`: o glob é
`supabase/migrations/*.sql` e subdiretórios ficam fora.

Eles referenciam objetos de uma modelagem antiga (`orders`, `delivery_value`,
`completed_at`) que o schema real (`lalamove_orders`) nunca teve. Foram
substituídos por versões corretas e aposentá-los permite que a cadeia inteira
rode do zero em banco descartável (etapas 240 e 271).

| Arquivo aposentado | Substituído por | No ledger de produção |
| --- | --- | --- |
| `20250102000002_cache_system_complete.sql` | `20261122090000_cache_system_backend.sql` | sim, sem statements (stub `comment-only` no topo + exceção `ledger-only/comment-only` em `scripts/db-audit/migration-evidence.json`) |
| `20251226000004_create_cache_views.sql` | `20261122090000_cache_system_backend.sql` | sim, sem statements (stub `comment-only` no topo + exceção `ledger-only/comment-only` em `scripts/db-audit/migration-evidence.json`) |
| `20250102000001_saved_filters.sql` | `20241231000000_saved_filters.sql` (versão completa, também aposentada como histórico) | sim, sem statements (stub `comment-only` + exceção `ledger-only/comment-only`) |
| `20261121201800_indices_alert_id_created_by.sql` | `20261123170000_indices_fk_faltantes.sql` | sim, sem statements (stub `comment-only` no topo + exceção `ledger-only/comment-only` em `scripts/db-audit/migration-evidence.json`) |
| `20261207120000_mfa_auditoria_corrigida.sql` | arquitetura atual: edge `mfa-session-log` (quem grava a trilha) + `20261212090000_fix_mfa_sessions_contrato.sql` (shape da tabela) | não |
| `20261231140000_aprovacao_motorista_exige_papel.sql` | volta com versão livre, em PR própria | não (a versão no ledger é `process_job_queue_stale_attempts`) |
| `20261231150000_etapa_do_pedido_grava_prazo.sql` | volta corrigida e com versão livre, em PR própria | não (a versão no ledger é `audit_log_insert_fechado`) |

## O que o ledger diz (consultado em 2026-12-29)

`select version, name, statements from supabase_migrations.schema_migrations`
devolve as **três primeiras** versões acima com `statements = null`: elas foram
aplicadas direto no banco, antes de existir arquivo no repositório, e o ledger
não guardou o SQL. Como o `check-migration-drift` só reclama de registro no
banco **sem arquivo no repo**, cada uma delas tem um stub inerte no topo de
`supabase/migrations/` (só comentário, registrado como
`ledger-only/comment-only` em `scripts/db-audit/migration-evidence.json`).

`20261207120000_mfa_auditoria_corrigida.sql` **não** consta no ledger: aposentá-lo
não muda nada em produção.

Não "conserte" as queries antigas trocando `orders` por `lalamove_orders`: isso
recriaria as views com o shape velho. Não apague os arquivos: o conteúdo é a
evidência do que existiu.