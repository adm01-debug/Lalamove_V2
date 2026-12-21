# ⏱️ Cron Jobs & Rotinas de Manutenção

Documentação viva dos jobs `pg_cron` e das rotinas de manutenção do banco de dados.
Fonte de verdade: `cron.job` / `cron.job_run_details`. Última auditoria: 19/12/2026
(28 jobs ativos, lidos direto de `cron.job` em produção).

> Para o estado real em produção rode
> `select jobname, schedule, active from cron.job order by jobname;`.
> As tabelas abaixo refletem o `cron.job` real (conferido em 19/12/2026); o que
> existe só em migration, sem estar agendado, aparece marcado na própria linha.

---

## Jobs ativos (`pg_cron`)

### Edge functions (via `net.http_post` / dispatcher)

| Job | Schedule | Frequência | Alvo |
|-----|----------|------------|------|
| `process-job-queue` | `* * * * *` | 1 min | `public.process_job_queue(20)` → drena `job_queue` para `job-worker` |
| `check-driver-alerts` | `*/2 * * * *` | 2 min | `/functions/v1/check-driver-alerts` (Guardian System) |
| `escalate-unacknowledged-alerts` | `*/5 * * * *` | 5 min | `/functions/v1/escalate-alerts` |
| `lalamove_uapi_token_refresh_hourly` | `17 * * * *` | 1 h | `/functions/v1/lalamove-token-refresh` |
| `bitrix24-process-queue-drain` | `*/5 * * * *` | 5 min | `/functions/v1/bitrix24-process-queue` — **só quando** existe linha `sync_status = 'pending'` em `bitrix24_sync` |
| `bitrix24_rotate_tokens_hourly` | `5 * * * *` | 1 h | `/functions/v1/rotate-tokens` (jobid 51) |
| `singu-sync-espelho` | `5 * * * *` | 1 h | `/functions/v1/singu-sync` (jobid 54) |
| `dp-sync-espelho` | `7 6,18 * * *` | 2×/dia | `/functions/v1/dp-sync` (jobid 55) |

Migrations: `20261122140000_fix_crons_dispatcher.sql` (`process-job-queue`,
`escalate-unacknowledged-alerts`, `lalamove_uapi_token_refresh_hourly`),
`20261123190000_cron_check_driver_alerts.sql` (`check-driver-alerts`).

> **Bitrix24 desagendado:** `20261221093000_cron_bitrix24_drain.sql` agendava
> `bitrix24-process-queue-drain`; ele e o `bitrix24_rotate_tokens_hourly` saíram de
> `cron.job` pela migration `20261221150000_descomissiona_bitrix24.sql`.

A chave usada no header vem de `vault.decrypted_secrets` (nome `dispatcher_key`),
nunca embutida no SQL. Sem esse secret o agendamento não é criado e a migration
emite `WARNING`.

### Reconciliação de pedidos Lalamove

| Job | Schedule | Frequência | Função executada |
|-----|----------|------------|------------------|
| `lalamove-sync-active` | `*/10 * * * *` | 10 min | `public.enqueue_lalamove_sync()` — enfileira `lalamove_sync` (varredura `lalamove-api action=sync`), prioridade 2, `dedup_key` por slot de 10 min |
| `lalamove-stale-order-monitor` | `6-56/10 * * * *` | 10 min | `public.monitor_stale_active_orders()` — pedido ativo sem sinal há mais de 1 h ganha sync próprio + **um** alerta `INTEGRATION_FAILURE` (não repete enquanto o alerta estiver aberto) |

Migration: `20261221094000_cron_sync_lalamove_reconciliacao.sql`.
Guarda de recência de 7 dias: pedidos parados há mais tempo não geram sync nem alerta.

### Cotações persistidas

| Job | Schedule | Frequência | Função executada |
|-----|----------|------------|------------------|
| `cotacoes-vencidas` | `*/5 * * * *` | 5 min | `public.marcar_cotacoes_vencidas()` — fecha em `lalamove_quotations` a cotação cujo `expires_at` (TTL de 5 min) venceu (jobid 72, migration `20261217200100_cron_cotacoes_vencidas.sql`) |

### Geo / mapas

| Job | Schedule | Frequência | Função executada |
|-----|----------|------------|------------------|
| `geo-jobs-refresh` | `1-59/5 * * * *` | 5 min | `public.refresh_geo_jobs()` — enfileira `eta_refresh` e `route_plan` |
| `geo-cache-prune` | `15 3 * * *` | diário 03:15 | `DELETE FROM public.geo_cache WHERE expires_at < now()` |
| `geo-budget-notify` | `0 */6 * * *` | 6 h | `public.geo_budget_notify_if_needed()` — avisa quando o orçamento geo estoura |

Migrations: `20261121194500_geo_jobs_scheduler.sql`, `20261122130100_geo_foundation.sql:200`.

### Cache / materialized views

| Job | Schedule | Frequência | O que atualiza |
|-----|----------|------------|----------------|
| `refresh-cache-views` | `3 * * * *` | 1 h (minuto 3) | `public.refresh_cache_view()` |
| `refresh-driver-stats-cache` | `*/15 * * * *` | 15 min | **Não está em produção.** Só existe no arquivo `20251226020000_create_materialized_views_cache.sql`, cujo DDL nunca rodou (ver nota abaixo) |
| `refresh-delivery-hourly-stats` | `5 * * * *` | 1 h | **Não está em produção.** Mesmo caso: migration não aplicada e a view-alvo não existe |
| `refresh-risk-distribution` | `*/30 * * * *` | 30 min | **Não está em produção.** Mesmo caso: migration não aplicada e a view-alvo não existe |

> Esta tabela foi conferida contra `cron.job` de producao: os unicos jobs de
> refresh/cache agendados sao `refresh-cache-views` (jobid 26) e
> `geo-jobs-refresh` (jobid 25). `refresh-driver-stats-cache`,
> `refresh-delivery-hourly-stats` e `refresh-risk-distribution` vem de
> `20251226020000_create_materialized_views_cache.sql`, arquivo marcado como nao
> aplicado em `20261123110000_cron_refresh_cache_views.sql`; as views que os dois
> ultimos atualizariam so nascem no mesmo arquivo. Nenhuma tela consome essas
> views. O cache das tres views vigentes e feito por `refresh-cache-views`, que
> chama `public.refresh_cache_view()` (singular) — nao existe
> `public.refresh_cache_views()`.

### Navegação (UX)

| Job | Schedule | Frequência | O que faz |
|-----|----------|------------|-----------|
| `navegacao-alerta-regressao` | `0 11 * * 1` | segunda 11:00 UTC (08:00 de Brasília) | `public.navegacao_regressao()` — compara a janela de 7 dias com a anterior e cria alerta `NAVIGATION_REGRESSION` quando a taxa de Voltar do navegador piora mais de 20% (mínimo de 50 telas abertas em cada janela) ou quando uma rota ganha `dead_end` que não tinha; grava em `alerts` e enfileira `notification` (`20261219121010_navegacao_alerta_regressao.sql`). Canal semente em `alert_configurations` com `recipients` vazio até o dono apontar o WhatsApp em `/alert-configurations` |

### Limpeza e retenção

| Job | Schedule | Frequência | O que remove |
|-----|----------|------------|--------------|
| `cleanup-old-job-queue` | `20 3 * * *` | diário 03:20 | `public.cleanup_old_jobs(30)` — `job_queue` com mais de 30 dias (jobid 69, migration `20261217180000_limpeza_fila_e_device_id.sql`) |
| `cleanup_observability_logs_daily` | `15 3 * * *` | diário 03:15 | `public.cleanup_old_observability_logs(30, 14)` (jobid 66) |
| `cleanup_processing_logs_daily` | `35 3 * * *` | diário 03:35 | `public.cleanup_processing_logs()` — `job_queue_processing_log` com mais de 7 dias (jobid 50) |
| `cleanup-webauthn-challenges-daily` | `40 3 * * *` | diário 03:40 | `public.limpar_desafios_de_passkey_vencidos()` — desafios de passkey vencidos há mais de 1 h (jobid 70). O job duplicado `limpar_desafios_de_passkey_vencidos` (jobid 77) é desagendado por `20261217190002_agenda_limpeza_desafio_passkey_job_unico.sql` (roda logo depois da `20261217190001`, que cria o job unico) |
| `daily-cleanup-with-logging` | `45 3 * * *` | diário 03:45 | `public.run_daily_cleanup_with_logging()` — tokens de reset expirados e tentativas de login antigas, com registro em `cron_job_logs` (jobid 4) |
| `cleanup-old-region-cache` | `50 3 * * *` | diário 03:50 | `public.cleanup_old_region_cache(90)` — cache de região com mais de 90 dias (jobid 6) |
| `cleanup-old-cron-logs` | `15 4 * * 0` | domingo 04:15 | `public.cleanup_old_cron_logs()` — `cron_job_logs` com mais de 30 dias (jobid 5) |
| `notification_messages_scrub_bodies` | `25 4 * * *` | diário 04:25 | `public.notification_messages_scrub_bodies(90)` — corpo das mensagens com mais de 90 dias (jobid 30) |
| `web-vitals-retencao` | `30 4 * * *` | diário 04:30 | `public.limpar_web_vitals_antigas()` — beacons de Web Vitals com mais de 90 dias (jobid 56) |
| `web-vitals-retencao` | `30 4 * * *` | diário 04:30 | `public.limpar_web_vitals_antigas()` — beacons de Web Vitals com mais de 90 dias (jobid 56) |
| `ui-navigation-retencao` | `40 4 * * *` | diário 04:40 | `public.limpar_eventos_de_navegacao_antigos()` — eventos de navegação (`ui_navigation_events`) com mais de 90 dias (item 166) |



`cleanup-old-jobs` (`0 3 * * *`, "jobs antigos da fila") **não existe** em
`cron.job`; a rotina real é `cleanup-old-job-queue` (`20 3 * * *`, jobid 69),
que chama `public.cleanup_old_jobs(30)`. O nome antigo
`cleanup-processing-logs` também não existe: o real é
`cleanup_processing_logs_daily`, com schedule `35 3 * * *` e não `0 4 * * *`.

**Fora da agenda desde 05/01/2027** (`20270105092000_limpezas_automaticas_fora_da_agenda.sql`):
`cleanup_audit_logs_daily` (`public.cleanup_old_audit_logs()`) e
`webhook-events-retencao` (`public.limpar_webhook_events_antigos()`) foram
desagendados por decisão de segurança; as funções continuam existindo e podem
ser reagendadas (ver tabela de rotinas sob demanda). Nenhum dos dois aparece em
`cron.job` em 19/12/2026.

Migration de `web-vitals-retencao`: `20261219093100_cron_web_vitals_retencao.sql`.
A função nasceu em `20261219093000_web_vitals.sql` com o comentário "(cron diario)",
mas nenhuma migration a agendava — `public.web_vitals` crescia sem limite.

### Partições de `tracking_events`

| Job | Schedule | Frequência | Função executada |
|-----|----------|------------|------------------|
| `rollup-contract-version-usage` | `30 0 3 * *` | diário 03:30 | `public.rollup_contract_version_usage(90)` — consolida o uso por versão de contrato (jobid 67; ainda sem execução registrada em `cron.job_run_details` em 19/12/2026) |
| `provision-tracking-partitions` | `5 0 1 * *` | dia 1 de cada mês, 00:05 | `public.provision_tracking_partitions()` |
| `prune-tracking-partitions` | `20 0 2 * *` | dia 2 de cada mês, 00:20 | `public.prune_tracking_events_partitions(6)` |

---

## Detalhamento das rotinas de partição

### `provision_tracking_partitions()`
Cria antecipadamente as partições mensais de `tracking_events` para o mês atual
e os 2 meses seguintes (via `ensure_tracking_events_partition`). Idempotente:
partições já existentes são ignoradas. Migra linhas presas na partição DEFAULT
quando necessário e aplica RLS + política de SELECT espelhando a tabela-pai.

### `prune_tracking_events_partitions(p_retention_months integer DEFAULT 6)`
Remove (DROP) partições de `tracking_events` mais antigas que a janela de
retenção (padrão: 6 meses). Deriva a data de corte a partir do nome da partição
(`tracking_events_yYYYYmMM`). Retorna JSON com as partições removidas.

---

## Rotinas de manutenção disponíveis (sob demanda / a agendar)

Estas funções existem e podem ser agendadas conforme a necessidade operacional:

| Função | Propósito | Retenção |
|--------|-----------|----------|
| `run_daily_cleanup()` | Limpa tokens expirados e tentativas de login antigas | Tokens: expirados; Login: 7 dias |
| `run_daily_cleanup_with_logging()` | Igual acima, registrando em `cron_job_logs` | — |
| `cleanup_expired_tokens()` | Remove tokens de reset expirados/usados | Usados: 7 dias |
| `cleanup_old_login_attempts()` | Remove tentativas de login e IPs bloqueados temporários | Tentativas: 7 dias; IPs temp: 1 dia |
| `cleanup_old_cron_logs()` | Remove logs de cron antigos | 30 dias |
| `limpar_webhook_events_antigos()` | Remove `webhook_events` em lotes — sem job ativo desde 05/01/2027 (o antigo `webhook-events-retencao` foi desagendado por `20270105092000`) | Recusas anônimas: 90 dias; eventos reais: 180 dias |
| `cleanup_old_audit_logs()` | Remove audit logs fora da janela de retenção — sem job ativo desde 05/01/2027 (o antigo `cleanup_audit_logs_daily` foi desagendado por `20270105092000`) | Configurável |

### Como agendar uma rotina diária de limpeza

```sql
select cron.schedule(
  'daily-cleanup',
  '0 3 * * *', -- todo dia às 03:00
  $$ select public.run_daily_cleanup_with_logging(); $$
);
```

`cron.schedule` usa o `jobname` como chave: chamar de novo com o mesmo nome
substitui o agendamento em vez de criar um duplicado. É o que torna as
migrations de cron idempotentes.

---

## Observabilidade

- Health por job: RPC `get_cron_jobs_health(p_runs_window integer DEFAULT 20)`
  (apenas admins) retorna último status, duração, taxa de falha e execuções
  consideradas por job.
- Painel: **System Health** consome essa RPC para exibir status e alertas de falha.
- Logs de execução das rotinas com logging: tabela `cron_job_logs`.

---

**Versão:** 2.0.0 · **Mantido por:** Engenharia de Dados