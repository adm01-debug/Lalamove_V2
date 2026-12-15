# Auditoria de branches — nenhum trabalho de agente perdido

Data: 2025-12-07 · Autor: sessão de execução do plano `docs/qa/04-PLANO.md`

Este documento registra **como** se provou que as ~100 branches antigas não
guarda trabalho pendente. Existe para que nenhuma sessão futura refaça a
auditoria nem apague uma branch sem o mesmo critério.

## O problema do critério errado

`git rev-list origin/main..origin/<branch>` devolve **0** para *todas* as
branches quando os merges foram por **squash** — o squash reescreve o commit,
então nenhum commit da branch é ancestral da `main`, mesmo com o conteúdo já
integrado. Por esse critério todas pareceriam "não absorvidas".

O critério correto é **conteúdo**, não histórico.

## Metodologia aplicada (3 filtros, em ordem)

### Filtro 1 — `main` tem alguma linha que a branch não tem?

```bash
git diff "origin/main:$f" "origin/<branch>:$f" | grep -c '^+[^+]'
```

Conta as linhas que **existem na branch e não existem na `main`**. Zero
significa que a `main` é superconjunto da branch em todos os arquivos tocados:
nada a recuperar.

Resultado: **3 branches** com zero linhas exclusivas.

### Filtro 2 — a branch é uma versão mais antiga?

Se, para todo arquivo tocado, a versão da `main` tem **linhas de tamanho igual ou
maior** que a da branch, ela é uma fotografia do passado. As branches de
"progresso" (`chore-progresso-*`, `docs-marca-*`) caem aqui: carregam o checklist
com **menos** etapas marcadas que a `main`.

| Branch | Etapas `[x]` |
|---|---|
| `main` | **253** |
| `claude/chore-progresso-consolida-261204-2230` | 169 |
| `copilot/chore-marca-etapa-011-260206-2030` | 161 |
| `copilot/chore-progresso-onda5-261204-1330` | 135 |

Resultado: **62 branches superadas** (a `main` tem a versão completa).

### Filtro 3 — para os arquivos exclusivos, foi remoção proposital?

Sobra o que existe na branch e **não existe** na `main`. Cada caso foi
conferido no histórico de remoção:

| Arquivo | Removido por | Por quê |
|---|---|---|
| `SwipeableApprovalCard.tsx` | #645 | sem nenhum consumidor |
| `AuditReportGenerator.tsx` | #645 | sem nenhum consumidor |
| `useApprovalActionsEnhanced.ts` | #645 | sem nenhum consumidor |
| `useOfflineStorage.ts` | #645 | sem nenhum consumidor |
| `circuitBreaker.ts` | #645 | sem nenhum consumidor |
| `useDriverEvaluations.ts` | #682 (etapa 207) | cópia morta do cálculo de risco |
| `apply-fixes/index.ts` | #598 (etapa 030) | edge de DDL destrutivo |
| `seed-fix-rls/index.ts` | #598 (etapa 030) | edge de DDL destrutivo |
| `20250102000002_cache_system_complete.sql` | #736 (etapa 271) | modelagem antiga aposentada |
| `20251226000004_create_cache_views.sql` | #736 (etapa 271) | modelagem antiga aposentada |
| `20261121201800_indices_alert_id_created_by.sql` | #736 (etapa 271) | modelagem antiga aposentada |

Nenhum desses arquivos tem consumidor na `main` (conferido por `grep` do nome
base em `src/` e `supabase/functions/`), e as 3 migrations aposentadas
continuam **no ledger de produção** — ou seja, o histórico do banco está
preservado.

## Casos que exigiram leitura de código

- **`fix-risk-rule-half-score`** e **`fix-avaliacao-failure-rate-percentual`**:
  mexem no `evaluate-driver`. A `main` (linha 553) já **corrigiu e foi além** —
  documenta "antes o motor aplicava metade" e agora soma o valor cheio da
  regra (`riskAnalysis.score + ruleBonus`).
- **`fix-mfa-auditoria`**: trazia `20261207120000_mfa_auditoria_corrigida.sql`
  (etapa 096). A `main` tem `20261212090000_fix_mfa_sessions_contrato.sql`, que
  corrige a mesma causa raiz de forma mais completa (superconjunto dos dois
  contratos da tabela) e **já está aplicada em produção**.
- **`fix-lockout-ip-server-side`** e **`feat-mfa-rotas-privilegio`**: os
  arquivos exclusivos (`login-guard/*`) entraram pelo PR do próprio autor,
  não por essas branches.

## Varredura de 13/12/2026 — arquivos que existiam só em branch

Rastreados pelo símbolo exportado e comparados com a `main`, um por um:

| Arquivo exclusivo da branch | Onde a `main` cobre | Situação |
| --- | --- | --- |
| `service-type.ts` (#429) | `supabase/functions/_shared/vehicleType.ts` (`toServiceTypeColumn`/`toVehicleTypeEnum`, usado em `lalamove-api/index.ts:27,854`) | coberto |
| `resposta-provedor.ts` (#442) | `lalamove-api/index.ts:1422-1430` (204 normalizado para 200) | coberto |
| `test-notification/recipients.ts` (#445) | `test-notification/resolveDestino.ts` (allowlist por `alert_configurations`, dedup, ordem por `updated_at`) | coberto e mais completo |
| `rule-config.ts` (#446) | `_shared/alert-rule.ts` (`ALERT_RULE_CHANNEL`, `pickAlertRuleRows` + teste) | coberto |
| `evaluate-driver/score.ts` (#502) | `evaluate-driver/index.ts:526-563` (soma cheia da regra, `Math.min(10, …)`) | coberto e superado |
| `sloCalculo.ts` (#494) | `src/hooks/useSLOMetrics.ts` | coberto e superado |
| `navigationHistory.ts` | `src/hooks/navegacao.ts` | coberto |
| `orderExportRows.ts` | `OrdersPage.tsx:138-178` | coberto |
| `pontualidade.ts` | `src/lib/onTimeRate.ts` | coberto |
| `guardianSignals.ts` | `ordersTable/config.ts:64-79` | coberto |
| `edge_secrets` (#495, parte b) | — | **pendente**: a `main` já devolve 503 `email_service_unavailable` em `new-device-alert/index.ts:63-82`; falta só o aviso na UI |

O `#537` (vocabulário de status do `geo_evaluate_tracking`) tinha delta real e
virou migration própria — ver `20261228150000_geo_status_live_vocabulary.sql`.

A varredura dos testes que existiam em branches revelou um bug de produção que
**não** estava em nenhuma branch: o botão Retry da Fila de Jobs chamava
`mark_job_failed`, RPC do job-worker que só aceita `PROCESSING`/`PENDING` e tem
`EXECUTE` revogado de `authenticated` — e a tela renderiza o botão exatamente
para `status === 'FAILED'`. Corrigido por `retry_job`
(`20261228160000_retry_job_manual.sql`) com teste em `supabase/tests/retry_job.test.sql`.

## Veredito

**Nenhuma branch contém trabalho de agente que não esteja na `main`.** As
exclusões listadas são remoções deliberadas de código morto ou de risco,
cobertas por PRs revisados.

As branches não foram apagadas por esta sessão. Apagá-las é uma decisão de
higiene separada e reversível (o GitHub mantém o SHA acessível por um tempo),
mas o conteúdo já está íntegro na `main`.

## Trabalho parcial da #495, item (b): chave do e-mail (13/12)

`docs/qa/05-PROGRESSO.md:583-584` (ref `origin-pull/495`) registra o item (b)
como pendente do dono: aplicar `20261130120000_edge_secrets_resend.sql` e
preencher a chave. A `main` só tinha o item (a) — a edge `new-device-alert`
devolvendo 503 `email_service_unavailable` (`index.ts:63-86`) —, então o alerta
de login em dispositivo novo continuava sem canal e sem ninguém ver a falha.

Recuperado nesta rodada:

- DDL do cofre `edge_secrets` (sem policy de SELECT, o valor nunca vai ao
  navegador), `edge_secret(text)` só para `service_role` e
  `alertas_email_sem_chave()` para `authenticated`: a migration desta branch
  (`20261229100000_edge_secrets_resend.sql`) foi absorvida pela #1129 como
  `20261231180000_edge_secrets_resend.sql` — não é duplicada aqui.
- `supabase/functions/_shared/resend-key.ts` — a chave vem do secret e, se
  faltar, do cofre; `new-device-alert/index.ts` passou a usar o helper.
- `src/hooks/useEstadoChaveEmail.ts` — restaurado da ref (blob `58836b46`).
- `SecurityDashboardPage.tsx` — card "Alerta de novo dispositivo não está sendo
  enviado" quando `configurada = false`.

Evidência (Postgres descartável `postgres:16-alpine`): migration aplicada duas
vezes sem erro; `authenticated` recebe `permission denied` na tabela e em
`edge_secret`; `anon` recebe `permission denied` na RPC nova; `service_role` lê
o valor; valor vazio/branco → `configurada = false`, `re_abc` → `true`.
