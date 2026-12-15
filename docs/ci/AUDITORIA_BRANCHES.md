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

## Revisão 2026-12-13 (2) — `geo_trigger.test.sql`: perda por absorção parcial

`supabase/tests/geo_trigger.test.sql` saiu da `main` na etapa 225 ("absorvido por
`02_scenarios.sql`"). Só dois dos oito casos chegaram lá — os cenários 14 e 15, que são os
casos 3 e 4 (raio/ETA). Ficaram sem cobertura: enfileiramento do aviso de aproximação
(chave `geo:` no `job_queue`), destinatário da coleta no payload, idempotência do aviso,
`DRIVER_ARRIVED_PICKUP` exigindo 2 ciclos, **notificação da entrega ligada e desligada**
e pedido sem coordenada de parada.

O caso 6 (entrega desligada `skipped` × ligada `queued`) é o mais grave: é exatamente o
defeito que a migration `20261128230000_geo_evaluate_tracking_notify_delivery.sql`
descreve — a reescrita da `20261122131000` perdeu `v_notify_del`, e a notificação de
entrega virava `skipped` com `job_id` nulo para **todo** pedido. Sem esse teste, a
regressão volta a poder passar despercebida.

Além disso o harness apontava `geo_evaluate_tracking` para `20261122131000` — a versão
**morta**. Teste provando isso: com a versão antiga o cenário novo falha
(`cenario 20: entrega ligada deve ficar queued, veio skipped`); com a atual passa.

**O que foi feito** (`supabase/tests/02_scenarios.sql` + `supabase/tests/run.sh`):

| Item | Origem | Destino |
|---|---|---|
| casos 1 e 2 (job `geo:`, destinatário, idempotência, 2 ciclos p/ "chegou") | caso 1, 2 e 5 do arquivo | cenário 19 |
| caso 6 (entrega `skipped` / `queued`) | caso 6 | cenário 20 (agora testa os dois lados) |
| caso 7 (pedido sem coordenada) | caso 7 | cenário 21 |
| `ETA` do harness | `20261122131000` (morta) | `20261128230000` (vigente) |

O arquivo original não volta: ele roda sobre `fixtures/geo_trigger_schema.sql`, um schema
paralelo que já divergiu de produção. Os casos passam a rodar no harness de verdade
(`00_stubs → 01_functions → 03_fixture → 02_scenarios`), que copia as funções reais das
migrations. Total: 954 linhas, 21 cenários, `TUDO OK`.

Vereditos fechados do restante da pasta `_arquivo_local_3dez` (tag
`arquivo/20261212/claude-chore-arquiva-copias-locais-3dez-261212-2340`):

| Arquivo | Veredito |
|---|---|
| `src/hooks/useOfflineStorage.ts` | **Recuperado e ligado (2026-12-13)** — reescrito sobre IndexedDB nativo, sem `idb`. `ApprovalsPage` cacheia a fila, desvia aprovar/reprovar/whitelist/blacklist para a fila quando `navigator.onLine` é falso e drena ao voltar o sinal. 5 testes em `src/hooks/__tests__/useOfflineStorage.test.ts`. |
| `src/components/ui/hero-metric.tsx` | Coberto — `DashboardHeroSection.tsx` tem `EnhancedMetricCard` com sparkline, comparação e animação; o arquivo nunca teve consumidor na própria branch (grep vazio). |
| `src/components/debug/AuditReportGenerator.tsx` | Obsoleto — `alert("PDF generation triggered...")` e comentários "placeholder"; nunca gerou PDF. |
| `.lintstagedrc` | Obsoleto — `lint-staged` não está no `package.json`. |
| `deno.lock` | Obsoleto — o repo usa npm/vitest. |
| `src/utils/exportUtils.ts` + teste | Obsoleto — versão antiga; a `main` tem `src/lib/exportUtils.ts` com teste de 301 linhas. |
| `src/pages/CacheStatusPage.tsx`, `src/pages/SystemHealthExpandedPage.tsx` | Superados — `App.tsx` redireciona as duas rotas para a página consolidada de sistema. |
| migrations `20250102000002`, `20251226000004`, `20261121201800` | Já aplicadas — os três carimbos estão em `supabase/migrations-ledger.txt` (281 linhas). |
| `src/utils/circuitBreaker.ts` | **Perda real** — restaurado com testes e ligado em `src/lib/lalamove-api.ts` (PR #1013). |
| `src/components/approvals/SwipeableApprovalCard.tsx` | **Perda real** — restaurado e ligado em `ApprovalsPage` no mobile (PR #1013). |

## Revisão 2026-12-13 — "sem consumidor" não é obsolescência

A auditoria acima respondeu **"o conteúdo está duplicado?"**. A regra do dono do
produto é outra: código sem consumidor é **trabalho de agente que parou no meio** —
termina-se e liga-se, não se apaga. Cada uma das 5 exclusões da `#645` foi
reconferida por dependência real (imports do arquivo contra a árvore da `main`) e
por documento de regra que cite o arquivo:

| Arquivo | Veredito | Evidência |
|---|---|---|
| `src/utils/circuitBreaker.ts` | **perda real — restaurado e ligado** | `docs/agentes/regras-dominio.md:83` afirma que "chamada externa passa por `src/utils/circuitBreaker.ts`". A `main` não tinha o arquivo: a regra existia sem implementação. Restaurado com mensagem em pt-BR, erro tipado `CircuitBreakerOpenError` e `isFailure` (erro de negócio 4xx não abre o circuito). Ligado em `src/lib/lalamove-api.ts` — `callLalamoveGateway` é o funil único de todas as chamadas ao gateway Lalamove, agora envolvido por `withCircuitBreaker` (5 falhas / 30s, um circuito por `target`). Teste: `src/utils/__tests__/circuitBreaker.test.ts`. |
| `src/components/approvals/SwipeableApprovalCard.tsx` | **perda real — restaurado e ligado** | `ApprovalsPage` só renderizava `ApprovalCard` (sem gesto); o swipe existia apenas no dashboard (`ApprovalQueue.tsx:191-221`). Restaurado e ligado em mobile via `useIsMobile()`; desktop continua com `ApprovalCard`. Todas as dependências já existiam na `main` (`RiskScoreGauge`, `UrgencyRing`/`PriorityBadge`/`UrgencyIndicator`, `riskLevelFromScore`, `Card variant="glass"`, `Button size="icon-sm"`). |
| `useApprovalActionsEnhanced.ts` | coberto | `ApprovalsPage.tsx:102,126,134` já usa `useApprovalAchievements` + `onApprovalSuccess`/`onRejectionSuccess`. |
| `useOfflineStorage.ts` | **recuperado (2026-12-13)** | Reescrito sem dependência externa: `openDatabase`/`withStore` sobre o IndexedDB nativo, no-op com log em `debug` onde ele não existe. `ApprovalsPage` passou a usar o hook: cache da fila visível offline, decisoes enfileiradas com aviso e drenagem no evento `online`. |
| `AuditReportGenerator.tsx` (`src/components/debug/`) | obsoleto | Nunca foi funcional: `alert("PDF generation triggered. In a CI environment, this would use a tool like 'md-to-pdf'.")` com comentários "placeholder"/"In a real environment". Não gera arquivo nenhum. |
| `CompactApprovalCard` (segundo export do `SwipeableApprovalCard.tsx`) | coberto | É a "compact version for lists"; o papel já é entregue por `ApprovalQueue.tsx:191-221` (`SwipeableListItem` + `ApprovalCard showActions={false}`). Restaurar criaria duas linhas compactas concorrentes. |

### Defeito no Filtro 1 deste documento

`git diff "origin/main:$f" "origin/<branch>:$f"` só considera arquivos que
existem **nos dois lados**. Arquivo que existe na branch e **não existe** na
`main` não entra na conta — foi exatamente por isso que os 5 arquivos acima
aparecem como "sem consumidor" em vez de "removidos do produto". O filtro correto
para essa classe é o do conjunto de objetos:

```bash
git rev-list --objects origin/main | cut -d' ' -f1 | sort > /tmp/main-objs
git ls-tree -r origin/<branch> | cut -f1 | sort -u > /tmp/branch-blobs
comm -13 /tmp/main-objs /tmp/branch-blobs   # blobs que nunca existiram na main
```

Rodado em 2026-12-13 sobre **949 refs** (138 branches remotas, 813 tags, 12
locais) contra os **16.055 objetos** da `main`: 480 refs tinham blob ausente,
720 blobs distintos. Desses, 345 eram arquivos com caminho inexistente na `main`
e 336 tinham linhas novas em arquivo existente; o restante (39) era subconjunto.
A triagem por símbolo exportado cobriu os casos ambíguos (`normalizedScore`,
`alertSuffix`, `vehicleTypeFor`, `describeOrderChanges`, `exportToExcel`,
`CacheStatusPage`, `SystemHealthExpandedPage`, `hero-metric`): todos têm
equivalente mais novo na `main` (`EnhancedMetricCard` em
`DashboardHeroSection.tsx` cobre `hero-metric` com sparkline e comparação).

### Snapshots visuais das telas internas

Os quadros `dashboard-desktop-light-chromium-linux.png` e
`orders-desktop-light-chromium-linux.png` existem em
`refs/autosave/claude/feat-testes-visuais-261209-1450` (e na tag
`arquivo/20261216/feat-testes-visuais-261209-1450`), mas são **anteriores** à
reforma do dashboard. Versioná-los transformaria `e2e/visual.e2e.ts` em vermelho
por diferença de layout: baseline se regenera com `--update-snapshots` quando
houver sessão (`E2E_ADMIN_EMAIL`/`E2E_ADMIN_PASSWORD`). Teste e ref documentados.

### Testes de unidade que só existiam nas refs (varredura de 13/12)

375 caminhos `*.test.ts(x)` aparecem em alguma ref; 34 não existem na `main`.
Triagem um a um:

| Arquivo | Veredito |
| --- | --- |
| `src/lib/__tests__/privilegedRoutesMfa.test.ts` | **portado, com correção** — a versão original usava `toContain('requireMFA')`, que aceita `requireMFA={false}` (MFA desligado). O regex agora exige o atributo ativo; contraprova feita nos dois formatos. |
| `src/utils/__tests__/circuitBreaker.test.ts` | já portado (`029ae947`), byte-idêntico ao blob `cd844aed` |
| `src/hooks/__tests__/useOfflineStorage.test.ts` | já portado, byte-idêntico ao blob `4c3f44e1` |
| `src/services/errorMonitoring.test.ts` | **portado e adaptado** — a escrita saiu do `fetch` REST para o RPC `upsert_runtime_error`; o teste trava a guarda `session.access_token` (contraprova: sem ela, 2 dos 3 casos falham) |
| `src/pages/PermissionsPage.test.ts` | superado — os 5 casos são idênticos aos de `src/lib/permissionKey.test.ts` (a lógica migrou de página para `lib`) |
| `src/hooks/useAlertSettings.test.ts` | superado — `mapAlertSettings` foi inlinado em `fetchSettings` e o recorte por canal virou `pickAlertRuleRows`, com `src/lib/alertRuleChannel.test.ts` cobrindo os mesmos casos |
| `src/utils/__tests__/exportUtils.test.ts` | superado — módulo vive em `src/lib/exportUtils.ts`, com teste próprio |
| `src/hooks/__tests__/{useJobQueue,useOfflineStorage*,useAnalyticsData,permissionKey}.test.ts` | variantes de path: o mesmo arquivo existe na `main` |
| `_arquivo_local_3dez/src/utils/__tests__/exportUtils.test.ts` | cópia local (`_arquivo_local_3dez`), não é fonte |
| `supabase/functions/*/…test.ts` | testes de edge que já estão na `main` no caminho vigente (ou, no caso de `password-reset-request/rules.test.ts`, pertencem à PR #1014) |


### Módulos órfãos que só existiam nas refs (varredura de 14/12)

Blobs que existem em alguma ref descartada e nunca chegaram à `main`. Cada um foi
comparado com o equivalente vigente antes de qualquer conclusão — nenhum foi
apagado, e o veredito registra onde a regra vive hoje.

| Arquivo (blob) | Símbolos | Veredito |
| --- | --- | --- |
| `src/lib/orderExportRows.ts` (`cc4fa5b7`) | `orderToExportRow`, `ordersToExportRows`, `exportFileName` | superado — `OrdersPage.tsx:142-176` monta as mesmas 15 colunas em `handleExport` e nomeia `pedidos-yyyyMMdd-HHmm`; `exportToCSV`/`exportToExcel` são os mesmos de `src/lib/exportUtils.ts` |
| `src/lib/pontualidade.ts` (`49476549`) | `pedidoNoPrazo` | superado — `src/lib/onTimeRate.ts` é a fonte única e já separa entrega mensurável de não mensurável, coberta por `onTimeRate.test.ts:17` |
| `src/lib/guardianSignals.ts` (`5a480296`) | `isStalled`, `stalledMinutes`, `isOffRoute`, `guardianAlert` | superado — `ordersTable/config.ts:65-78` (`getGuardianAlert`) emite os selos Motorista Parado / Desvio de Rota / Falta POD lendo o **alerta aberto**, que é a mesma correção de M-046 (não comparar tolerância configurada), com contraprova em `OrdersTable.test.tsx:92` |
| `src/hooks/sloCalculo.ts` (`542b168b`) | `calcularDisponibilidade`, `calcularTaxaFalha` | superado — `useSLOMetrics.ts:157-166` (`availabilityPercent`/`failureRatePercent`) já limita falhas a requisições e mantém `frontendErrors` fora do denominador, coberto por `useSLOAvailability.test.ts` (A-044) |
| `src/__tests__/improvements-validation.test.tsx` (`0caf360e`) | — | descartado com razão — o arquivo testa a si mesmo: declara `const getQueryClient = () => ...` e `const hasRequiredRole = ...` dentro do próprio teste e valida esses mocks, sem importar nenhum módulo de produção |
### Testes de edge ausentes na `main` (varredura de 14/12)

132 caminhos `supabase/functions/**/*.test.ts` aparecem em alguma ref; 118 estão na
`main`. Os 14 restantes, um a um:

| Arquivo na ref | Veredito |
| --- | --- |
| `_shared/order-status.test.ts` | renomeado — vive como `_shared/orderStatus.test.ts` |
| `lalamove-api/vehicleType.test.ts` | renomeado — vive como `_shared/vehicleType.test.ts` |
| `test-notification/recipients.test.ts` | renomeado — vive como `send-notification/recipients.test.ts` |
| `check-driver-alerts/limiares.test.ts` | renomeado — vive como `check-driver-alerts/thresholds.test.ts` |
| `check-driver-alerts/liveOrder.test.ts` | descartado com razão — o arquivo **replica** `function pedidoVivo(status)` dentro do próprio teste e valida esse clone; não importa o fonte. A regra (M-053) vive em `_shared/orderStatus.ts` e no filtro de `check-driver-alerts/index.ts` |
| `check-driver-alerts/rule-config.test.ts` | superado — `_shared/alert-rule.test.ts` cobre a mesma regra consolidada ("a linha do canal da regra vence, em qualquer ordem") |
| `evaluate-driver/persistencia.test.ts` | causa raiz já corrigida — `saveEvaluation` na `main` desestrutura `error` e loga (comentário no próprio código), e o dado crítico (risco no motorista) usa `throw` em `driverUpdateError`. O retorno booleano da ref não tem consumidor e a guarda de nomes divergiu (`blockAlertError`/`approvalQueueError` não existem) |
| `evaluate-driver/score.test.ts` | obsoleto — `score.ts`/`applyRuleBonus` não existem; a soma integral da regra está inline em `evaluate-driver/index.ts` (`ruleBonus += score_impact`) |
| `lalamove-api/no-content-status.test.ts` | superado — `cancel-204.test.ts` cobre a mesma causa raiz (204 com corpo) e inclui `change-driver` |
| `lalamove-api/service-type.test.ts` | superado — `_shared/vehicleType.test.ts` cobre "LALAGO (padrão da tela) não derruba mais o insert" e o CHECK dos 14 tipos |
| `lalamove-gateway/rateLimit.test.ts` | **não portar** — a ref exige `usageRatio === 90` (percentual). O contrato vigente é fração 0-1 desde a etapa 205: `_shared/lalamove-rate-limits.ts:15`, trigger `>= 0.95` (`20260723132258`) e UI `* 100` (`LalamoveQuotaPage.tsx:285`), coberto por `useLalamoveQuota.test.ts:100` |
| `lalamove-webhook/podPreserve.test.ts` | obsoleto — replica `mergeEvent` localmente; o webhook da `main` não trata POD (`pod_url` só existe em `src/`) |
| `new-device-alert/ordem-cliente.test.ts` | superado — `_shared/contract-catch-scope.test.ts` barra a mesma classe de defeito de forma global |
| `password-reset-request/rules.test.ts` | pertence à PR #1014 |

## A lista de remoções de 05/12: o que devia voltar e o que não devia (13/12)

`docs/auditorias/PENDENCIAS_DOCS_X_REALIDADE_2026-12-05.md:696` registra cinco
arquivos removidos por "não terem nenhum import": `useApprovalActionsEnhanced`,
`useDriverEvaluations`, `useOfflineStorage`, `SwipeableApprovalCard` e
`AuditReportGenerator`. Dois deles **deveriam** voltar e voltaram nesta PR
(`useOfflineStorage` e `SwipeableApprovalCard`, com teste e uso na
`ApprovalsPage`). Os outros três:

| Arquivo | Veredito | Evidência |
| --- | --- | --- |
| `src/hooks/useDriverEvaluations.ts` | **já está na `main`, byte a byte** | blob `67ab66f3` idêntico em `origin/main`; consumido por `EvaluationsPage.tsx:18` (`useCreateEvaluation`) |
| `src/hooks/useApprovalActionsEnhanced.ts` | descarte correto | não compila: chama `useAchievementsContext()` sem importá-lo e usa `approval.driverId` (o tipo `DriverApproval` em `src/types/index.ts:81-93` é camelCase, mas o hook base devolve o registro do banco); a intenção — celebrar conquista na aprovação — **já vive** em `useApprovalAchievements` (`src/hooks/useAchievementsSystem.tsx`), ligado em `ApprovalsPage.tsx:102` |
| `src/components/debug/AuditReportGenerator.tsx` | descarte correto | é um placeholder declarado no próprio código ("This is a placeholder..."), com `alert()` e sem rota/consumidor; nenhum plano em `docs/` pede geração de PDF de auditoria — o `build` antigo só gerava um arquivo de texto falso (`docs/AUDITORIA_TECNICA_2026-09.md:107`) |

## Candidatos de front que só existiam nas refs (13/12)

| Arquivo (ref) | Veredito | Evidência |
| --- | --- | --- |
| `src/hooks/navigationHistory.ts` + `NavigationHistoryProvider.tsx` (blobs `31043678`, `95fa25a8`) | **superado pela versão em uso** | a `main` tem `src/hooks/navegacao.ts` (retorno em tupla `[previous, historico]` + pilha de overlays `OverlayStack`) e `src/hooks/navegacaoProviders.tsx`, montado em `App.tsx:155`; `back-button.tsx:26` e `MobileBottomNav.tsx:87` já consomem, com `useNavigationHistory.test.tsx` cobrindo UX-012/UX-021 e `destinoDeVoltar` |
| `src/lib/authLockout.ts` (blob `78866db5`) | obsoleto | chama a edge `auth-lockout`, que **não existe** (`ls supabase/functions` não tem essa pasta); o vigente é `login-guard` (`useLoginLockout.ts:27`) com fallback nas RPCs `check_login_lockout_v2`/`record_failed_login_v2` (`:64`, `:94`) |
| `src/components/GlobalSearchAdvanced.tsx` + `src/hooks/useGlobalSearch.ts` (blobs `26ab710c`, `91cd3a18`) | duplicaria a busca vigente; melhoria anotada | a `main` já tem o ponto único `CommandPaletteEnhanced.tsx` (212 linhas) + `useCommandPaletteSearch.ts` (245), com recentes, favoritos, Fuse com destaque de match, atalhos rápidos e filtro por papel (`meetsRole`, `:181`). O que a ref tinha de diferente — abas por tipo e filtros de status/período — não foi portado: o palette vigente já agrupa os resultados por tipo com cabeçalho (`CommandPaletteEnhanced.tsx:135-158`) sobre um modal pequeno, e filtros de status/período não têm consumidor em nenhum fluxo de busca. Ressuscitar o componente criaria um segundo ponto de busca — decisão: manter um único ponto |

## Edge functions órfãs (só nas refs)

Auditadas contra `origin/main:supabase/functions/`. **Nenhuma das sete existe na `main`** — todas foram removidas de propósito ou nunca entraram. Blob citado = conteúdo mais recente em `git rev-list --objects --all`.

| Edge | blob | O que fazia | Veredito |
|---|---|---|---|
| `apply-fixes` | `1c7acc8d` (64 linhas) | `service_role` + statements de correção avulsa; `docs/API_CONTRACTS.md:217` já a lista como "fora da camada, de propósito" | **Não volta.** DDL/escrita direta sem migration; `docs/auditorias/AUDITORIA_LEDGER_MIGRATIONS_2026-11.md:42-43` registra que as tabelas `entity_versions`, `system_logs`, `cache_views`, `saved_filters` foram removidas junto com ela |
| `exec-sql` | `67d9dd4f` (62 linhas) | executa SQL arbitrário com `service_role` | **Não volta.** Bypass total de RLS por HTTP; `docs/ANALISE_EXAUSTIVA_E_PLANO_INTEGRACAO_2026-11-21.md:510` pede explicitamente desligar |
| `seed-fix-rls` | `0e3ce6e7` (132 linhas) | semeia dados e ajusta RLS com `service_role` | **Não volta.** Mesmo motivo; já registrado nesta auditoria como "edge de DDL destrutivo" (#598, etapa 030) |
| `migrate-helper` | `b45eed00` (34 linhas) | migração pontual, protegida por chave estática **hardcoded no próprio arquivo** | **Não volta.** §8: segredo em código. Reforça o QA-003 (credenciais no histórico de repo público) — a chave está exposta no histórico e a função não existe mais, então não há nada a rotacionar no serviço, só a registrar |
| `mapbox-proxy` | `eb8a4121` (365 linhas) | proxy de geocode/reverse/directions/matrix/isochrone/optimization/map-matching/static-image/tilequery para `api.mapbox.com` | **Arquitetura alternativa, não trabalho perdido.** A `main` entregou `get-mapbox-token` (`:16-19`, roles admin/manager/operator via `requireRole`) e o cliente fala com a Mapbox direto. Sem consumidor na `main`; reabrir só se o token no bundle virar requisito de segurança |
| `auth-lockout` | ver §removidos de 05/12 | lockout via edge | **Obsoleto.** Vigente é `login-guard` + RPCs `check_login_lockout_v2`/`record_failed_login_v2` (`src/hooks/useLoginLockout.ts:27,64,94`) |
| `password-reset-request` | 3 blobs | pedia reset de senha | **Em andamento, não descartado:** é o produtor que a [#1014](https://github.com/adm01-debug/Lalamove_V2/pull/1014) implementa (fila `password_reset_queue`, DDL aguardando aprovação) |

## Migrations órfãs (só nas refs)

Método: 775 caminhos existem apenas nas refs/`arquivo/*`, nunca na `main`
(`comm -23` entre os paths de `git rev-list --objects --all` e `git ls-tree -r origin/main`).
Desses, **32 são migrations `.sql`**. Para cada uma extraí os nomes de objeto do SQL e
cruzei com `git grep` na `main`. Resultado:

| Situação | Quantas | Quais |
|---|---|---|
| Conteúdo já na `main` por outro caminho | 26 | `20261122013423_geo_match_confidence`, `20261122131000_geo_route_replan_and_eta_delay`, `20261123190000_revoke_anon_geo_rpcs` (blob idêntico), `20261128160000_geo_evaluate_tracking_vars`, `20261128170000_reverter_auto_admin_em_massa`, `20261128180000_alertas_seguranca_enfileiram_notificacao`, `20261128200000_geo_blocks_baseline`, `20261128203000_job_queue_remove_policies_2025`, `20261129000000_guarda_authenticated_full_access`, `20261129010000_drop_public_view_alert_configs`, `20261129020000_process_job_queue_conta_tentativa`, `20261129160000_padroniza_usage_ratio_percentual`, `20261130120000_edge_secrets_resend` (PR #1017), `20261130130000_driver_evaluations_failure_rate_percentual` (`20261204190000`), `20261130140000_lalamove_quota_percentual`, `20261130150000_mfa_sessions_auditoria`, `20261130160000_tracking_events_fks` (`20261208100000`), `20261201000000_rotate_tokens_cron` (`20261206180000`), `20261201120000_decide_driver_approval_rpc` (`20261208090000_aprovacao_motorista_transacional`), `20261201130000_geo_tracking_status_vocabulary` (PR #1015), `20261207120000_mfa_auditoria_corrigida`, `20261208120000_geo_tracking_insert_old_guard`, `20261228140000_email_has_account` (PR #1014), `20261228150000_geo_status_live_vocabulary`, `20261228160000_retry_job_manual` (PR #1016), `20261228230000_webhook_events_retencao_e_contador` (retenção em `20261220090000`; o contador por janela e o índice único dela foram superados por `lalamove-webhook/signatureAggregate.ts:1-21`, registrado em `docs/auditorias/PENDENCIAS_DOCS_X_REALIDADE_2026-12-05.md:204`) |
| Recuperadas nesta PR | 4 | num arquivo só: `20261229200000_recupera_migrations_orfas.sql` (abaixo) |
| Superada (mesmo alerta, grafia que a `main` não adotou) | 1 | `20261224120000_alert_driver_opted_out`: `DRIVER_OPTED_OUT` duplica o `DRIVER_OPT_OUT` da `20261222090000`, que é o valor que `job-worker/index.ts:260` entrega pelo enum. Recuperar a grafia morta deixaria uma opção de `alert_type` que nunca casa com `alert_configurations` |
| Descartada sem incorporação | 0 | nenhuma saiu sem incorporação ou recuperação |

### As 4 recuperadas (`20261229200000_recupera_migrations_orfas.sql`)

| Origem | O que faz | Verificação |
|---|---|---|
| `20261201140000_status_history_guard` | CHECK `lalamove_status_history_status_vocabulary` (NOT VALID) — a coluna virou `text` em `20261122120100:55-64` e ficou sem vocabulário | Postgres descartável: aceita `ON_GOING`, rejeita `PIXELADO`; 2ª aplicação idempotente |
| `20261201150000_lalamove_orders_status_transition_guard` | trigger `trg_guard_order_status_transition` — estado final imutável e não-regressão da ordem dos estados | Postgres descartável: bloqueia `ON_GOING→PENDING` e `CANCELLED→ON_GOING`; permite reenvio idêntico, avanço e cancelamento de estado vivo |
| `20261224120000_alert_driver_opt_out` | `alert_type += DRIVER_OPT_OUT` | teste: valor válido do enum |
| `20261226153000_alert_type_mensageria_operacional` | `alert_type += ` os 5 `MESSAGING_*` | teste: os 5 valores válidos |

O bloco `opted_out` foi removido do arquivo depois que o job `Deno Contract Tests` reprovou
(`alert_type sem entrada em ALERT_TYPES: DRIVER_OPTED_OUT`): o guarda `job-worker/alert-types.test.ts`
varre todas as migrations e exige que cada valor de `alert_type` exista em `ALERT_TYPES`; como a `main`
usa `DRIVER_OPT_OUT`, o valor duplicado seria um enum morto. No lugar do bloco ficou o comentário com
o motivo. `deno test --allow-all job-worker/` → **67 passed / 0 failed**.

`check-migrations-least-privilege` OK (a única `SECURITY DEFINER` do trigger não é exposta);
`check-crons-deduplicados` e `check-fk-autoria` verdes; migration aplicada 2× no descartável sem erro.

### Arquivos recuperados ajustados para as guardas atuais da `main`

Código recuperado de ref antiga entra desatualizado em relação às guardas que a `main` ganhou depois.
Dois guardas reprovaram o código do `SwipeableApprovalCard` e foram corrigidos no arquivo, não relaxados:

| Guarda | Reprovação | Correção no arquivo recuperado |
|---|---|---|
| `src/__tests__/a11y-estatica.test.ts` (etapas 129/130/131) | `text-[10px]` em 3 pontos (rótulos de estatística e badges de risco) | trocado por `text-xs` (12 px), o mínimo da guarda |
| `src/__tests__/perf-img-lazy.test.ts` (etapa 502) | `<img>` da foto do motorista sem `width`/`height`/`loading`/`decoding` | `width={48} height={48} loading="lazy" decoding="async"` |

`performance-budget.json` → `total-assets` subiu de 2030 para 2036 KB. Motivo medido, não presumido:
o CI da PR mediu **2033,6 KB gzip** (build local: 2027,9 KB) com `circuitBreaker`, `SwipeableApprovalCard`
e `useOfflineStorage` de volta; a folga anterior era 1 KB de medição + 0,5 KB de ruído, insuficiente para
os ~4 KB de código recuperado. Teto = 2033,6 + 1 + 0,5. É afrouxamento de guarda de CI, registrado aqui
de propósito: quem revisar deve confirmar que 4 KB é o custo real das funcionalidades devolvidas.

### Por que `status_history_guard` é seguro apesar do CHECK

A migration órfã foi escrita contra o problema de eventos "sem mudança de status" gravando
`'ON_GOING'` de preenchimento. Esse problema **já foi corrigido na `main` por outro caminho**:
`lalamove-webhook/index.ts:979` tem o comentário literal "Etapa 130: status REAL do pedido — este
evento nao muda estado" e grava `podStatusAtual`/`codeStatusAtual`/`editStatusAtual` em vez de
`ON_GOING`. O CHECK entra como rede de proteção para quem escrever por fora.

O único valor fora do vocabulário é `DRIVER_CHANGED`, gravado por `lalamove-api/index.ts:1293`.
Ele está na lista do CHECK (`:44`), então não quebra — conferido linha a linha nos quatro
escritores de `lalamove_status_history` na `main`.

## Módulos de edge órfãos (só nas refs)

Os 8 arquivos de `supabase/functions` que existiam em branch e nunca chegaram à `main`, e o que cada um virou. Nenhum símbolo exportado por eles existe na `main` com o mesmo nome; a pergunta foi se a **funcionalidade** ficou.

| Arquivo órfão | Linhas | Situação | Evidência na `main` |
|---|---|---|---|
| `_shared/order-status.ts` | 52 | **recuperado e ligado** | ver abaixo |
| `check-driver-alerts/rule-config.ts` | 53 | superado | `check-driver-alerts/index.ts:134` `pickAlertRuleRows` + `:144-146` `is_enabled !== false` |
| `evaluate-driver/score.ts` | 11 | superado | cálculo inline em `evaluate-driver/index.ts:559-562` (mesmo `Math.min(10, ...)` e `Math.round(x*10)/10`) |
| `lalamove-api/service-type.ts` | 57 | superado | `_shared/vehicleType.ts` (`toVehicleTypeEnum`, `toServiceTypeColumn`), usado em `lalamove-api/index.ts:855` |
| `lalamove-api/resposta-provedor.ts` | 39 | superado | normalização do 204 inline em `lalamove-api/index.ts:1422-1430`, coberta por `cancel-204.test.ts` |
| `test-notification/recipients.ts` | 81 | superado | `test-notification/resolveDestino.ts` (allowlist de destinatário) + `resolveDestino.test.ts` |
| `geo-gateway/_resolver.ts` | 19 | superado | `geo-gateway/resolver.ts` + `resolver.test.ts` |
| `geo-gateway/_types.ts` | 49 | superado | `geo-gateway/providers/types.ts` |

### `_shared/order-status.ts` — o que faltava de verdade

O módulo é o vocabulário de status das etapas 126-130. A migration `20261122120000` acrescentou `QUOTED`, `ASSIGNING_DRIVER` e `DELIVERING` ao enum `order_status` (`:16-18`), mas cada consumidor manteve a lista antiga. Na `main` a Etapa 129 chegou a **um** dos dois sincronizadores do CRM:

- `bitrix24-process-queue/index.ts:214-225` — preserva a etapa quando não há mapeamento (comentário da Etapa 129 e `logger.error`), correto.
- `bitrix24-sync/index.ts:365` — ainda fazia `STAGE_ID: stageMapping?.bitrix_stage_id || "NEW"`, ou seja, `DELIVERING`/`ASSIGNING_DRIVER` voltavam o negócio para a primeira coluna a cada sincronização.
- `_shared/messaging/notify-driver.ts:74` — `ACTIVE_ORDER_STATUSES = ["PENDING","MATCHED","ON_GOING","PICKED_UP"]`, sem os três status novos: o aviso ao motorista nunca saía neles.

Recuperado como `supabase/functions/_shared/order-status-vocabulary.ts` (conteúdo original, cabeçalho de rastreabilidade) e ligado nos dois consumidores: `notify-driver.ts` passa a usar `STATUS_LIVE` e `bitrix24-sync` usa `bitrixStageFor`, que devolve `null` quando não há mapeamento nem padrão conhecido para o chamador não mexer na etapa.

Verificado: `deno check` verde nos três arquivos; `deno test supabase/functions/_shared/messaging/` → 181 passed / 0 failed (inclui os 6 novos casos de `__tests__/orderStatusVocabulary.test.ts`: os três status novos contam como pedido vivo, entram nos gatilhos geo certos, encerrados ficam fora, `bitrixStageFor` preserva etapa com `null` e mapeamento cadastrado vence o padrão); `deno test supabase/functions/bitrix24-spa-sync/` → 17 passed / 0 failed.

## Módulos de `src/` órfãos (só nas refs)

Os 12 arquivos de `src/` que existiam em branch e nunca chegaram à `main`, com a evidência de cada veredito. Critério: o **nome do componente/hook não existe na `main`** nem existe equivalente funcional em outro arquivo.

| Arquivo órfão | Linhas | Situação | Evidência na `main` |
|---|---|---|---|
| `hooks/navigationHistory.ts` + `hooks/NavigationHistoryProvider.tsx` | 41 + 35 | superado | `hooks/navegacaoProviders.tsx:11` `NavigationHistoryProvider`, ligado em `App.tsx:155` e usado por `useNavigationHistory.test.tsx` |
| `hooks/useApprovalActionsEnhanced.ts` | 97 | superado | `ApprovalsPage.tsx:31` usa `useApprovalAchievements` de `useAchievementsSystem.tsx`; o wrapper ainda importava `useApprovalActions` de `usePendingApprovals` (módulo que não existe) e chamava `useAchievementsContext()` fora de escopo |
| `hooks/useGlobalSearch.ts` | 191 | superado | busca é `CommandPaletteEnhanced` (`App.tsx:12,141`), que já agrupa resultado por tipo; um segundo ponto de busca seria regressão de UX |
| `lib/authLockout.ts` | 30 | superado | `login-guard/index.ts:1-15` é a mesma ideia executada no servidor (IP de `x-forwarded-for`, valor do corpo ignorado); `useLoginLockout.ts:60,92` chama a edge |
| `components/debug/AuditReportGenerator.tsx` | 35 | descartado com motivo | o próprio arquivo se declara *placeholder* e o botão faz `alert("PDF generation triggered...")` — não é funcionalidade, é esqueleto de teste de CI |
| `components/ui/hero-metric.tsx` | 293 | descartado com motivo | nenhuma referência a `hero-metric`/`HeroMetric` em nenhuma ref do repositório: componente sem consumidor e sem origem de dados |
| `pages/CacheStatusPage.tsx` | 239 | superado | `pages/CacheMonitoringPage.tsx` já usa `useCacheViews` + `useCachedStats` e tem rota |
| `pages/SystemHealthExpandedPage.tsx` | 322 | superado | `pages/SystemHealthPage.tsx:5` usa `useSystemHealthExpanded` e ocupa `/system-health` (`App.tsx:170`) |
| `components/layout/header/{HeaderNotifications,HeaderSearch,HeaderUser}.tsx` | — | **falso órfão** | esses arquivos existem em `src/components/layout/` na `main`; a ref antiga tinha a estrutura em subpasta `header/` (divisão da etapa 108). Comparar por caminho, não por nome |
| `utils/exportUtils.ts` | 142 | **falso órfão** | o módulo da `main` é `src/lib/exportUtils.ts`, usado por 8 páginas (ex.: `ReportsPage.tsx:2`) |
| `src/components/approvals/SwipeableApprovalCard.tsx`, `src/utils/circuitBreaker.ts`, `src/hooks/useOfflineStorage.ts` | — | recuperados | PR #1013 (mergeado na `main` por `84cb1cc6`) |

Os únicos testes órfãos que apontavam para módulos **existentes** na `main` (`useLalamoveQuota.test.ts`, `useMapSettings.test.ts`, `useAlertSettings.test.ts`, `permissionKey.test.ts`, `PermissionsPage.test.ts`) já têm arquivo equivalente em `__tests__/` na `main`; os demais (`useAnalyticsData.test.ts`, `useJobQueue.test.ts`, `privilegedRoutesMfa.test.ts`, `errorMonitoring.test.ts`, `accessibility.spec.ts`) importam apenas caminhos inexistentes.

## Órfãos dentro da `main` (varredura de 14/12)

Arquivos que já estão na `main` mas não têm consumidor. Pela regra de que "sem consumidor não é
obsolescência", cada um foi aberto e classificado.

| Arquivo | Situação | Decisão |
|---|---|---|
| `hooks/useAchievementsSystem.tsx` (`AchievementPoints`) | **estava ligado pela metade**: `AchievementsProvider` montado em `App.tsx:135`, conquistas desbloqueadas em `ApprovalsPage.tsx:141-176`, mas o placar de pontos nunca era renderizado | **ligado** na PR #1018 (`<AchievementPoints />` no cabeçalho de `ApprovalsPage`, com o mock do teste de estados) |
| `components/ui/chart.tsx` | zero importações de `ui/chart`; as 10 telas com recharts (`TelemetryCharts`, `AnalyticsDashboardPage`, `SLODashboardPage`, `RateLimitDashboardPage`, `LalamoveQuotaPage`…) montam `ResponsiveContainer` direto | **mantido**: é o wrapper shadcn (`ChartContainer`) sem uso. Migrar 10 telas é refactor de escopo próprio, não desta recuperação — registrado aqui para não voltar a aparecer como "arquivo morto" |
| `components/ui/hero-metric.tsx` | nenhuma referência em nenhuma ref | descartado com motivo (ver tabela acima) |

## Testes de edge órfãos (só nas refs)

12 arquivos de teste de `supabase/functions` que nunca chegaram à `main`. Foi rodado cada um contra o código atual (copiado para o diretório de origem como `__orfao__*.test.ts`, rodado com `deno test --allow-read --allow-env --allow-net` e removido em seguida). Falhar aqui não significa perda: significa que o teste exige um **nome de variável ou de função** que a `main` resolveu de outro jeito. O que importa é se a propriedade que ele protege existe.

| Teste órfão | Resultado | Propriedade que ele protege | Situação na `main` |
|---|---|---|---|
| `evaluate-driver/persistencia.test.ts` | 2 falhas | `saveEvaluation` confere `error` antes de logar sucesso; updates de risco conferem `error` | atendida: `evaluate-driver/index.ts:698-704` (erro antes do log), `:588-589` (`driverUpdateError` **lança**), `:619-621` (`queueError`), `:635-647` (`approvalAlertError`) |
| `check-driver-alerts/limiares.test.ts` | 2 falhas | limiar da tela vence o padrão da tabela; a linha de regra é sempre a mesma | atendida: `index.ts:41-48` (`warning_minutes`/`critical_minutes` com `DEFAULT_STOPPED_*`), `_shared/alert-rule.ts` (`ALERT_RULE_CHANNEL = "in_app"`) |
| `check-driver-alerts/rule-config.test.ts` | falha | regra do alerta não é sobrescrita por linha de outro canal | atendida: `_shared/alert-rule.ts` é o mesmo módulo, com o canal `in_app` como precedência |
| `evaluate-driver/score.test.ts` | falha | bônus da regra soma integral e o score para em 10 | atendida: `evaluate-driver/index.ts:559-562` |
| `lalamove-api/service-type.test.ts` | falha | `serviceType` nunca vira valor fora do enum/CHECK | atendida: `_shared/vehicleType.ts` (`toVehicleTypeEnum`, `toServiceTypeColumn`), usado em `index.ts:855` |
| `lalamove-api/no-content-status.test.ts` | falha | 204 do provedor não vira 500 depois do efeito | atendida: `lalamove-api/index.ts:1422-1430` + `cancel-204.test.ts` |
| `lalamove-api/vehicleType.test.ts` | 1 ok / 1 falha | derivação moto/carro/van/caminhão | atendida: `_shared/vehicleType.ts:43` (`toVehicleTypeEnum`) |
| `_shared/order-status.test.ts` | falha | vocabulário único de status | **era perda real**: recuperado em `_shared/order-status-vocabulary.ts` e ligado nos dois consumidores (ver seção anterior) |
| `new-device-alert/ordem-cliente.test.ts` | 1 ok / 1 falha | sem `RESEND_API_KEY` a requisição inválida responde 422, não 500 | atendida: `new-device-alert/index.ts:56` valida antes, `:66-80` devolve 503 declarado antes de construir o cliente (`:82`) |
| `lalamove-webhook/podPreserve.test.ts` | 3 ok | POD preservado na atualização de status | atendida (o teste passa contra a `main`) |
| `check-driver-alerts/liveOrder.test.ts` | 2 ok | alerta só em pedido vivo | atendida (o teste passa contra a `main`) |
| `lalamove-gateway/rateLimit.test.ts` | erro de tipo | rate limit do gateway | não portável como está: importa `./index.ts` da edge e o tipo do `deno test` da versão corrente não fecha |

Nenhum desses testes foi portado: os dois que passam (`podPreserve`, `liveOrder`) são guardas de fonte e o CI só roda arquivos de edge listados explicitamente em `.github/workflows/ci.yml` — incluí-los é mudança de workflow, que pela regra do dono vai em PR própria.

## Cobertura da varredura: 487 arquivos só nas refs

Fechamento da varredura. A lista de partida compara **todo blob existente em qualquer ref** com o que está na `main` (`git rev-list --objects --all`, filtrando só blobs, contra `git ls-tree -r origin/main`): **2.259 arquivos nas refs, 487 fora da `main`**. Dessas 487, as pastas abaixo somam 400 e cada uma tem veredito; as 87 restantes são as já registradas nas seções anteriores (módulos de edge, módulos de `src`, testes, migrations).

| Grupo | Arquivos | Veredito |
|---|---|---|
| `docs/contexto/*` | 300 | snapshot automático de contexto (gerado por script, `scripts/ai-context`); não é código, a `main` tem a pasta viva em `docs/` |
| `supabase/functions/*` | 35 | seções "Módulos de edge órfãos" e "Testes de edge órfãos" |
| `supabase/migrations/*` | 34 | 26 já presentes, 4 recuperadas na migration `20261229200000`, 1 superada (registrada acima), 2 são desta PR e da #1017 |
| `src/hooks/*` | 16 | seção "Módulos de `src/` órfãos" + testes abaixo |
| `src/lib/*` | 9 | abaixo |
| `src/components/*` | 7 | `SwipeableApprovalCard` recuperado nesta PR; `Header*` são falsos órfãos (vivem em `src/components/layout/`); `GlobalSearchAdvanced`, `AuditReportGenerator` e `hero-metric` com motivo registrado |
| `src/utils/*` | 4 | `circuitBreaker` recuperado nesta PR; `exportUtils` é falso órfão (vive em `src/lib/`) |
| `src/pages/*` | 4 | `CacheStatusPage` e `SystemHealthExpandedPage` superados; `PermissionsPage.test.ts` abaixo |
| demais `src/*` | 6 | abaixo |
| `supabase/tests/*` | 2 | `retry_job.test.sql` está na #1016; `geo_trigger.test.sql` é a versão anterior de `supabase/tests/geo_functions.test.sql` (a `main` evoluiu o arquivo) |
| raiz do repo (`lalamove_*`, `.env`, `_tmp_*`, `bun.lock`, `.impeccable/`) | 26 | documentação e levantamento da fase inicial do projeto, fora do repo desde então; `.env` **nunca** entra (segredo); `_tmp_*.json` são rascunhos de sessão de outro agente |

### Decisões desta rodada

| Arquivo órfão | Veredito | Evidência |
|---|---|---|
| `src/lib/guardianSignals.ts` (+ teste) | superado | `ordersTable/config.ts:54-77` (`buildOpenAlertsByOrder` + `getGuardianAlert`) usa o alerta aberto do pedido, que é o que o órfão pedia; `__tests__/OrdersTable.test.tsx:92-121` cobre |
| `src/lib/orderExportRows.ts` (+ teste) | superado | `OrdersPage.tsx:138-171` (Etapa 193) exporta o filtro inteiro com as mesmas colunas em PT-BR, CSV e XLSX |
| `src/lib/pontualidade.ts` (+ teste) | superado | `src/lib/onTimeRate.ts:1-60` é a fonte única, com `unmeasured` e `rate: null`; testes em `useSLAMetrics`, `useDashboardStats` e `advancedReports/resumos` |
| `src/hooks/sloCalculo.ts` (+ teste) | superado | `useSLOMetrics.ts:154-174` (`availabilityPercent`/`failureRatePercent` com `Math.min`) + `useSLOAvailability.test.ts` — mesma correção de disponibilidade negativa |
| `src/hooks/useEstadoChaveEmail.ts` (+ teste) | recuperado na **#1017** | a branch `claude/feat-aviso-chave-email-261214-2000` traz o hook, o teste, o painel de Segurança e a migration que cria `alertas_email_sem_chave()` |
| `src/pages/PermissionsPage.test.ts` | **portado em parte** | era o `permissionKey.test.ts` da `main` mais um caso: o separador `-` do UUID não pode ser o separador da chave. Esse caso foi trazido para `src/lib/permissionKey.test.ts` (6 testes verdes) |
| `src/services/errorMonitoring.test.ts` | superado | `errorMonitoring.ts:92-96` já exige `session.access_token` antes de gravar; o teste ainda espera o caminho REST direto (`/rest/v1/runtime_error_logs`), que hoje é a RPC `upsert_runtime_error` |
| `src/__tests__/accessibility.spec.ts` | superado | `e2e/a11y.e2e.ts` (Etapa 134) faz axe em 6 telas com `@axe-core/playwright`, que é a dependência instalada; o órfão usava `axe-playwright`, que não está no `package.json` |
| `src/__tests__/improvements-validation.test.tsx` | descartado com motivo | reimplementa as funções **dentro do próprio teste** (`getQueryClient`, `hasRequiredRole`) e testa as cópias, não o código do app — não protege nada |
| `docs/REPORT_AUDITORIA_ENTERPRISE.md` | não portado | relatório de 14/05/2026 com status que já não corresponde ao código (diz MFA parcial, hoje há `mfa_sessions_auditoria` e `privilegedRoutesMfa`); os pendentes que lista são app mobile e chat, fora deste repositório |
| testes órfãos de hooks com import quebrado (`useAlertSettings`, `useAnalyticsData`, `useLalamoveQuota`, `useMapSettings`, `useOfflineStorage`, `permissionKey`, `privilegedRoutesMfa`) | testes de módulos que não existem na `main` | cada um cobre um módulo da sua seção de origem; onde o módulo foi superado, o teste também — e onde foi recuperado (`useOfflineStorage`), o teste veio junto |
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

## Revisão 2026-12-13 (2) — `geo_trigger.test.sql`: perda por absorção parcial

`supabase/tests/geo_trigger.test.sql` saiu da `main` na etapa 225 ("absorvido por
`02_scenarios.sql`"). Só dois dos oito casos chegaram lá — os cenários 14 e 15, que são os
casos 3 e 4 (raio/ETA). Ficaram sem cobertura: enfileiramento do aviso de aproximação
(chave `geo:` no `job_queue`), destinatário da coleta no payload, idempotência do aviso,
`DRIVER_ARRIVED_PICKUP` exigindo 2 ciclos, **notificação da entrega ligada e desligada**
e pedido sem coordenada de parada.

O caso 6 (entrega desligada `skipped` × ligada `queued`) é o mais grave: é exatamente o
defeito que a migration `20261128230000_geo_evaluate_tracking_notify_delivery.sql`
descreve — a reescrita da `20261122131000` perdeu `v_notify_del`, e a notificação de
entrega virava `skipped` com `job_id` nulo para **todo** pedido. Sem esse teste, a
regressão volta a poder passar despercebida.

Além disso o harness apontava `geo_evaluate_tracking` para `20261122131000` — a versão
**morta**. Teste provando isso: com a versão antiga o cenário novo falha
(`cenario 20: entrega ligada deve ficar queued, veio skipped`); com a atual passa.

**O que foi feito** (`supabase/tests/02_scenarios.sql` + `supabase/tests/run.sh`):

| Item | Origem | Destino |
|---|---|---|
| casos 1 e 2 (job `geo:`, destinatário, idempotência, 2 ciclos p/ "chegou") | caso 1, 2 e 5 do arquivo | cenário 19 |
| caso 6 (entrega `skipped` / `queued`) | caso 6 | cenário 20 (agora testa os dois lados) |
| caso 7 (pedido sem coordenada) | caso 7 | cenário 21 |
| `ETA` do harness | `20261122131000` (morta) | `20261128230000` (vigente) |

O arquivo original não volta: ele roda sobre `fixtures/geo_trigger_schema.sql`, um schema
paralelo que já divergiu de produção. Os casos passam a rodar no harness de verdade
(`00_stubs → 01_functions → 03_fixture → 02_scenarios`), que copia as funções reais das
migrations. Total: 954 linhas, 21 cenários, `TUDO OK`.

Vereditos fechados do restante da pasta `_arquivo_local_3dez` (tag
`arquivo/20261212/claude-chore-arquiva-copias-locais-3dez-261212-2340`):

| Arquivo | Veredito |
|---|---|
| `src/hooks/useOfflineStorage.ts` | **Recuperado e ligado (2026-12-13)** — reescrito sobre IndexedDB nativo, sem `idb`. `ApprovalsPage` cacheia a fila, desvia aprovar/reprovar/whitelist/blacklist para a fila quando `navigator.onLine` é falso e drena ao voltar o sinal. 5 testes em `src/hooks/__tests__/useOfflineStorage.test.ts`. |
| `src/components/ui/hero-metric.tsx` | Coberto — `DashboardHeroSection.tsx` tem `EnhancedMetricCard` com sparkline, comparação e animação; o arquivo nunca teve consumidor na própria branch (grep vazio). |
| `src/components/debug/AuditReportGenerator.tsx` | Obsoleto — `alert("PDF generation triggered...")` e comentários "placeholder"; nunca gerou PDF. |
| `.lintstagedrc` | Obsoleto — `lint-staged` não está no `package.json`. |
| `deno.lock` | Obsoleto — o repo usa npm/vitest. |
| `src/utils/exportUtils.ts` + teste | Obsoleto — versão antiga; a `main` tem `src/lib/exportUtils.ts` com teste de 301 linhas. |
| `src/pages/CacheStatusPage.tsx`, `src/pages/SystemHealthExpandedPage.tsx` | Superados — `App.tsx` redireciona as duas rotas para a página consolidada de sistema. |
| migrations `20250102000002`, `20251226000004`, `20261121201800` | Já aplicadas — os três carimbos estão em `supabase/migrations-ledger.txt` (281 linhas). |
| `src/utils/circuitBreaker.ts` | **Perda real** — restaurado com testes e ligado em `src/lib/lalamove-api.ts` (PR #1013). |
| `src/components/approvals/SwipeableApprovalCard.tsx` | **Perda real** — restaurado e ligado em `ApprovalsPage` no mobile (PR #1013). |

## Revisão 2026-12-13 — "sem consumidor" não é obsolescência

A auditoria acima respondeu **"o conteúdo está duplicado?"**. A regra do dono do
produto é outra: código sem consumidor é **trabalho de agente que parou no meio** —
termina-se e liga-se, não se apaga. Cada uma das 5 exclusões da `#645` foi
reconferida por dependência real (imports do arquivo contra a árvore da `main`) e
por documento de regra que cite o arquivo:

| Arquivo | Veredito | Evidência |
|---|---|---|
| `src/utils/circuitBreaker.ts` | **perda real — restaurado e ligado** | `docs/agentes/regras-dominio.md:83` afirma que "chamada externa passa por `src/utils/circuitBreaker.ts`". A `main` não tinha o arquivo: a regra existia sem implementação. Restaurado com mensagem em pt-BR, erro tipado `CircuitBreakerOpenError` e `isFailure` (erro de negócio 4xx não abre o circuito). Ligado em `src/lib/lalamove-api.ts` — `callLalamoveGateway` é o funil único de todas as chamadas ao gateway Lalamove, agora envolvido por `withCircuitBreaker` (5 falhas / 30s, um circuito por `target`). Teste: `src/utils/__tests__/circuitBreaker.test.ts`. |
| `src/components/approvals/SwipeableApprovalCard.tsx` | **perda real — restaurado e ligado** | `ApprovalsPage` só renderizava `ApprovalCard` (sem gesto); o swipe existia apenas no dashboard (`ApprovalQueue.tsx:191-221`). Restaurado e ligado em mobile via `useIsMobile()`; desktop continua com `ApprovalCard`. Todas as dependências já existiam na `main` (`RiskScoreGauge`, `UrgencyRing`/`PriorityBadge`/`UrgencyIndicator`, `riskLevelFromScore`, `Card variant="glass"`, `Button size="icon-sm"`). |
| `useApprovalActionsEnhanced.ts` | coberto | `ApprovalsPage.tsx:102,126,134` já usa `useApprovalAchievements` + `onApprovalSuccess`/`onRejectionSuccess`. |
| `useOfflineStorage.ts` | **recuperado (2026-12-13)** | Reescrito sem dependência externa: `openDatabase`/`withStore` sobre o IndexedDB nativo, no-op com log em `debug` onde ele não existe. `ApprovalsPage` passou a usar o hook: cache da fila visível offline, decisoes enfileiradas com aviso e drenagem no evento `online`. |
| `AuditReportGenerator.tsx` (`src/components/debug/`) | obsoleto | Nunca foi funcional: `alert("PDF generation triggered. In a CI environment, this would use a tool like 'md-to-pdf'.")` com comentários "placeholder"/"In a real environment". Não gera arquivo nenhum. |
| `CompactApprovalCard` (segundo export do `SwipeableApprovalCard.tsx`) | coberto | É a "compact version for lists"; o papel já é entregue por `ApprovalQueue.tsx:191-221` (`SwipeableListItem` + `ApprovalCard showActions={false}`). Restaurar criaria duas linhas compactas concorrentes. |

### Defeito no Filtro 1 deste documento

`git diff "origin/main:$f" "origin/<branch>:$f"` só considera arquivos que
existem **nos dois lados**. Arquivo que existe na branch e **não existe** na
`main` não entra na conta — foi exatamente por isso que os 5 arquivos acima
aparecem como "sem consumidor" em vez de "removidos do produto". O filtro correto
para essa classe é o do conjunto de objetos:

```bash
git rev-list --objects origin/main | cut -d' ' -f1 | sort > /tmp/main-objs
git ls-tree -r origin/<branch> | cut -f1 | sort -u > /tmp/branch-blobs
comm -13 /tmp/main-objs /tmp/branch-blobs   # blobs que nunca existiram na main
```

Rodado em 2026-12-13 sobre **949 refs** (138 branches remotas, 813 tags, 12
locais) contra os **16.055 objetos** da `main`: 480 refs tinham blob ausente,
720 blobs distintos. Desses, 345 eram arquivos com caminho inexistente na `main`
e 336 tinham linhas novas em arquivo existente; o restante (39) era subconjunto.
A triagem por símbolo exportado cobriu os casos ambíguos (`normalizedScore`,
`alertSuffix`, `vehicleTypeFor`, `describeOrderChanges`, `exportToExcel`,
`CacheStatusPage`, `SystemHealthExpandedPage`, `hero-metric`): todos têm
equivalente mais novo na `main` (`EnhancedMetricCard` em
`DashboardHeroSection.tsx` cobre `hero-metric` com sparkline e comparação).

### Snapshots visuais das telas internas

Os quadros `dashboard-desktop-light-chromium-linux.png` e
`orders-desktop-light-chromium-linux.png` existem em
`refs/autosave/claude/feat-testes-visuais-261209-1450` (e na tag
`arquivo/20261216/feat-testes-visuais-261209-1450`), mas são **anteriores** à
reforma do dashboard. Versioná-los transformaria `e2e/visual.e2e.ts` em vermelho
por diferença de layout: baseline se regenera com `--update-snapshots` quando
houver sessão (`E2E_ADMIN_EMAIL`/`E2E_ADMIN_PASSWORD`). Teste e ref documentados.

### Testes de unidade que só existiam nas refs (varredura de 13/12)

375 caminhos `*.test.ts(x)` aparecem em alguma ref; 34 não existem na `main`.
Triagem um a um:

| Arquivo | Veredito |
| --- | --- |
| `src/lib/__tests__/privilegedRoutesMfa.test.ts` | **portado, com correção** — a versão original usava `toContain('requireMFA')`, que aceita `requireMFA={false}` (MFA desligado). O regex agora exige o atributo ativo; contraprova feita nos dois formatos. |
| `src/utils/__tests__/circuitBreaker.test.ts` | já portado (`029ae947`), byte-idêntico ao blob `cd844aed` |
| `src/hooks/__tests__/useOfflineStorage.test.ts` | já portado, byte-idêntico ao blob `4c3f44e1` |
| `src/services/errorMonitoring.test.ts` | **portado e adaptado** — a escrita saiu do `fetch` REST para o RPC `upsert_runtime_error`; o teste trava a guarda `session.access_token` (contraprova: sem ela, 2 dos 3 casos falham) |
| `src/pages/PermissionsPage.test.ts` | superado — os 5 casos são idênticos aos de `src/lib/permissionKey.test.ts` (a lógica migrou de página para `lib`) |
| `src/hooks/useAlertSettings.test.ts` | superado — `mapAlertSettings` foi inlinado em `fetchSettings` e o recorte por canal virou `pickAlertRuleRows`, com `src/lib/alertRuleChannel.test.ts` cobrindo os mesmos casos |
| `src/utils/__tests__/exportUtils.test.ts` | superado — módulo vive em `src/lib/exportUtils.ts`, com teste próprio |
| `src/hooks/__tests__/{useJobQueue,useOfflineStorage*,useAnalyticsData,permissionKey}.test.ts` | variantes de path: o mesmo arquivo existe na `main` |
| `_arquivo_local_3dez/src/utils/__tests__/exportUtils.test.ts` | cópia local (`_arquivo_local_3dez`), não é fonte |
| `supabase/functions/*/…test.ts` | testes de edge que já estão na `main` no caminho vigente (ou, no caso de `password-reset-request/rules.test.ts`, pertencem à PR #1014) |


### Módulos órfãos que só existiam nas refs (varredura de 14/12)

Blobs que existem em alguma ref descartada e nunca chegaram à `main`. Cada um foi
comparado com o equivalente vigente antes de qualquer conclusão — nenhum foi
apagado, e o veredito registra onde a regra vive hoje.

| Arquivo (blob) | Símbolos | Veredito |
| --- | --- | --- |
| `src/lib/orderExportRows.ts` (`cc4fa5b7`) | `orderToExportRow`, `ordersToExportRows`, `exportFileName` | superado — `OrdersPage.tsx:142-176` monta as mesmas 15 colunas em `handleExport` e nomeia `pedidos-yyyyMMdd-HHmm`; `exportToCSV`/`exportToExcel` são os mesmos de `src/lib/exportUtils.ts` |
| `src/lib/pontualidade.ts` (`49476549`) | `pedidoNoPrazo` | superado — `src/lib/onTimeRate.ts` é a fonte única e já separa entrega mensurável de não mensurável, coberta por `onTimeRate.test.ts:17` |
| `src/lib/guardianSignals.ts` (`5a480296`) | `isStalled`, `stalledMinutes`, `isOffRoute`, `guardianAlert` | superado — `ordersTable/config.ts:65-78` (`getGuardianAlert`) emite os selos Motorista Parado / Desvio de Rota / Falta POD lendo o **alerta aberto**, que é a mesma correção de M-046 (não comparar tolerância configurada), com contraprova em `OrdersTable.test.tsx:92` |
| `src/hooks/sloCalculo.ts` (`542b168b`) | `calcularDisponibilidade`, `calcularTaxaFalha` | superado — `useSLOMetrics.ts:157-166` (`availabilityPercent`/`failureRatePercent`) já limita falhas a requisições e mantém `frontendErrors` fora do denominador, coberto por `useSLOAvailability.test.ts` (A-044) |
| `src/__tests__/improvements-validation.test.tsx` (`0caf360e`) | — | descartado com razão — o arquivo testa a si mesmo: declara `const getQueryClient = () => ...` e `const hasRequiredRole = ...` dentro do próprio teste e valida esses mocks, sem importar nenhum módulo de produção |
### Testes de edge ausentes na `main` (varredura de 14/12)

132 caminhos `supabase/functions/**/*.test.ts` aparecem em alguma ref; 118 estão na
`main`. Os 14 restantes, um a um:

| Arquivo na ref | Veredito |
| --- | --- |
| `_shared/order-status.test.ts` | renomeado — vive como `_shared/orderStatus.test.ts` |
| `lalamove-api/vehicleType.test.ts` | renomeado — vive como `_shared/vehicleType.test.ts` |
| `test-notification/recipients.test.ts` | renomeado — vive como `send-notification/recipients.test.ts` |
| `check-driver-alerts/limiares.test.ts` | renomeado — vive como `check-driver-alerts/thresholds.test.ts` |
| `check-driver-alerts/liveOrder.test.ts` | descartado com razão — o arquivo **replica** `function pedidoVivo(status)` dentro do próprio teste e valida esse clone; não importa o fonte. A regra (M-053) vive em `_shared/orderStatus.ts` e no filtro de `check-driver-alerts/index.ts` |
| `check-driver-alerts/rule-config.test.ts` | superado — `_shared/alert-rule.test.ts` cobre a mesma regra consolidada ("a linha do canal da regra vence, em qualquer ordem") |
| `evaluate-driver/persistencia.test.ts` | causa raiz já corrigida — `saveEvaluation` na `main` desestrutura `error` e loga (comentário no próprio código), e o dado crítico (risco no motorista) usa `throw` em `driverUpdateError`. O retorno booleano da ref não tem consumidor e a guarda de nomes divergiu (`blockAlertError`/`approvalQueueError` não existem) |
| `evaluate-driver/score.test.ts` | obsoleto — `score.ts`/`applyRuleBonus` não existem; a soma integral da regra está inline em `evaluate-driver/index.ts` (`ruleBonus += score_impact`) |
| `lalamove-api/no-content-status.test.ts` | superado — `cancel-204.test.ts` cobre a mesma causa raiz (204 com corpo) e inclui `change-driver` |
| `lalamove-api/service-type.test.ts` | superado — `_shared/vehicleType.test.ts` cobre "LALAGO (padrão da tela) não derruba mais o insert" e o CHECK dos 14 tipos |
| `lalamove-gateway/rateLimit.test.ts` | **não portar** — a ref exige `usageRatio === 90` (percentual). O contrato vigente é fração 0-1 desde a etapa 205: `_shared/lalamove-rate-limits.ts:15`, trigger `>= 0.95` (`20260723132258`) e UI `* 100` (`LalamoveQuotaPage.tsx:285`), coberto por `useLalamoveQuota.test.ts:100` |
| `lalamove-webhook/podPreserve.test.ts` | obsoleto — replica `mergeEvent` localmente; o webhook da `main` não trata POD (`pod_url` só existe em `src/`) |
| `new-device-alert/ordem-cliente.test.ts` | superado — `_shared/contract-catch-scope.test.ts` barra a mesma classe de defeito de forma global |
| `password-reset-request/rules.test.ts` | pertence à PR #1014 |

## A lista de remoções de 05/12: o que devia voltar e o que não devia (13/12)

`docs/auditorias/PENDENCIAS_DOCS_X_REALIDADE_2026-12-05.md:696` registra cinco
arquivos removidos por "não terem nenhum import": `useApprovalActionsEnhanced`,
`useDriverEvaluations`, `useOfflineStorage`, `SwipeableApprovalCard` e
`AuditReportGenerator`. Dois deles **deveriam** voltar e voltaram nesta PR
(`useOfflineStorage` e `SwipeableApprovalCard`, com teste e uso na
`ApprovalsPage`). Os outros três:

| Arquivo | Veredito | Evidência |
| --- | --- | --- |
| `src/hooks/useDriverEvaluations.ts` | **já está na `main`, byte a byte** | blob `67ab66f3` idêntico em `origin/main`; consumido por `EvaluationsPage.tsx:18` (`useCreateEvaluation`) |
| `src/hooks/useApprovalActionsEnhanced.ts` | descarte correto | não compila: chama `useAchievementsContext()` sem importá-lo e usa `approval.driverId` (o tipo `DriverApproval` em `src/types/index.ts:81-93` é camelCase, mas o hook base devolve o registro do banco); a intenção — celebrar conquista na aprovação — **já vive** em `useApprovalAchievements` (`src/hooks/useAchievementsSystem.tsx`), ligado em `ApprovalsPage.tsx:102` |
| `src/components/debug/AuditReportGenerator.tsx` | descarte correto | é um placeholder declarado no próprio código ("This is a placeholder..."), com `alert()` e sem rota/consumidor; nenhum plano em `docs/` pede geração de PDF de auditoria — o `build` antigo só gerava um arquivo de texto falso (`docs/AUDITORIA_TECNICA_2026-09.md:107`) |

## Candidatos de front que só existiam nas refs (13/12)

| Arquivo (ref) | Veredito | Evidência |
| --- | --- | --- |
| `src/hooks/navigationHistory.ts` + `NavigationHistoryProvider.tsx` (blobs `31043678`, `95fa25a8`) | **superado pela versão em uso** | a `main` tem `src/hooks/navegacao.ts` (retorno em tupla `[previous, historico]` + pilha de overlays `OverlayStack`) e `src/hooks/navegacaoProviders.tsx`, montado em `App.tsx:155`; `back-button.tsx:26` e `MobileBottomNav.tsx:87` já consomem, com `useNavigationHistory.test.tsx` cobrindo UX-012/UX-021 e `destinoDeVoltar` |
| `src/lib/authLockout.ts` (blob `78866db5`) | obsoleto | chama a edge `auth-lockout`, que **não existe** (`ls supabase/functions` não tem essa pasta); o vigente é `login-guard` (`useLoginLockout.ts:27`) com fallback nas RPCs `check_login_lockout_v2`/`record_failed_login_v2` (`:64`, `:94`) |
| `src/components/GlobalSearchAdvanced.tsx` + `src/hooks/useGlobalSearch.ts` (blobs `26ab710c`, `91cd3a18`) | duplicaria a busca vigente; melhoria anotada | a `main` já tem o ponto único `CommandPaletteEnhanced.tsx` (212 linhas) + `useCommandPaletteSearch.ts` (245), com recentes, favoritos, Fuse com destaque de match, atalhos rápidos e filtro por papel (`meetsRole`, `:181`). O que a ref tinha de diferente — abas por tipo e filtros de status/período — não foi portado: o palette vigente já agrupa os resultados por tipo com cabeçalho (`CommandPaletteEnhanced.tsx:135-158`) sobre um modal pequeno, e filtros de status/período não têm consumidor em nenhum fluxo de busca. Ressuscitar o componente criaria um segundo ponto de busca — decisão: manter um único ponto |

## Edge functions órfãs (só nas refs)

Auditadas contra `origin/main:supabase/functions/`. **Nenhuma das sete existe na `main`** — todas foram removidas de propósito ou nunca entraram. Blob citado = conteúdo mais recente em `git rev-list --objects --all`.

| Edge | blob | O que fazia | Veredito |
|---|---|---|---|
| `apply-fixes` | `1c7acc8d` (64 linhas) | `service_role` + statements de correção avulsa; `docs/API_CONTRACTS.md:217` já a lista como "fora da camada, de propósito" | **Não volta.** DDL/escrita direta sem migration; `docs/auditorias/AUDITORIA_LEDGER_MIGRATIONS_2026-11.md:42-43` registra que as tabelas `entity_versions`, `system_logs`, `cache_views`, `saved_filters` foram removidas junto com ela |
| `exec-sql` | `67d9dd4f` (62 linhas) | executa SQL arbitrário com `service_role` | **Não volta.** Bypass total de RLS por HTTP; `docs/ANALISE_EXAUSTIVA_E_PLANO_INTEGRACAO_2026-11-21.md:510` pede explicitamente desligar |
| `seed-fix-rls` | `0e3ce6e7` (132 linhas) | semeia dados e ajusta RLS com `service_role` | **Não volta.** Mesmo motivo; já registrado nesta auditoria como "edge de DDL destrutivo" (#598, etapa 030) |
| `migrate-helper` | `b45eed00` (34 linhas) | migração pontual, protegida por chave estática **hardcoded no próprio arquivo** | **Não volta.** §8: segredo em código. Reforça o QA-003 (credenciais no histórico de repo público) — a chave está exposta no histórico e a função não existe mais, então não há nada a rotacionar no serviço, só a registrar |
| `mapbox-proxy` | `eb8a4121` (365 linhas) | proxy de geocode/reverse/directions/matrix/isochrone/optimization/map-matching/static-image/tilequery para `api.mapbox.com` | **Arquitetura alternativa, não trabalho perdido.** A `main` entregou `get-mapbox-token` (`:16-19`, roles admin/manager/operator via `requireRole`) e o cliente fala com a Mapbox direto. Sem consumidor na `main`; reabrir só se o token no bundle virar requisito de segurança |
| `auth-lockout` | ver §removidos de 05/12 | lockout via edge | **Obsoleto.** Vigente é `login-guard` + RPCs `check_login_lockout_v2`/`record_failed_login_v2` (`src/hooks/useLoginLockout.ts:27,64,94`) |
| `password-reset-request` | 3 blobs | pedia reset de senha | **Em andamento, não descartado:** é o produtor que a [#1014](https://github.com/adm01-debug/Lalamove_V2/pull/1014) implementa (fila `password_reset_queue`, DDL aguardando aprovação) |

## Migrations órfãs (só nas refs)

Método: 775 caminhos existem apenas nas refs/`arquivo/*`, nunca na `main`
(`comm -23` entre os paths de `git rev-list --objects --all` e `git ls-tree -r origin/main`).
Desses, **32 são migrations `.sql`**. Para cada uma extraí os nomes de objeto do SQL e
cruzei com `git grep` na `main`. Resultado:

| Situação | Quantas | Quais |
|---|---|---|
| Conteúdo já na `main` por outro caminho | 26 | `20261122013423_geo_match_confidence`, `20261122131000_geo_route_replan_and_eta_delay`, `20261123190000_revoke_anon_geo_rpcs` (blob idêntico), `20261128160000_geo_evaluate_tracking_vars`, `20261128170000_reverter_auto_admin_em_massa`, `20261128180000_alertas_seguranca_enfileiram_notificacao`, `20261128200000_geo_blocks_baseline`, `20261128203000_job_queue_remove_policies_2025`, `20261129000000_guarda_authenticated_full_access`, `20261129010000_drop_public_view_alert_configs`, `20261129020000_process_job_queue_conta_tentativa`, `20261129160000_padroniza_usage_ratio_percentual`, `20261130120000_edge_secrets_resend` (PR #1017), `20261130130000_driver_evaluations_failure_rate_percentual` (`20261204190000`), `20261130140000_lalamove_quota_percentual`, `20261130150000_mfa_sessions_auditoria`, `20261130160000_tracking_events_fks` (`20261208100000`), `20261201000000_rotate_tokens_cron` (`20261206180000`), `20261201120000_decide_driver_approval_rpc` (`20261208090000_aprovacao_motorista_transacional`), `20261201130000_geo_tracking_status_vocabulary` (PR #1015), `20261207120000_mfa_auditoria_corrigida`, `20261208120000_geo_tracking_insert_old_guard`, `20261228140000_email_has_account` (PR #1014), `20261228150000_geo_status_live_vocabulary`, `20261228160000_retry_job_manual` (PR #1016), `20261228230000_webhook_events_retencao_e_contador` (retenção em `20261220090000`; o contador por janela e o índice único dela foram superados por `lalamove-webhook/signatureAggregate.ts:1-21`, registrado em `docs/auditorias/PENDENCIAS_DOCS_X_REALIDADE_2026-12-05.md:204`) |
| Recuperadas nesta PR | 4 | num arquivo só: `20261229200000_recupera_migrations_orfas.sql` (abaixo) |
| Superada (mesmo alerta, grafia que a `main` não adotou) | 1 | `20261224120000_alert_driver_opted_out`: `DRIVER_OPTED_OUT` duplica o `DRIVER_OPT_OUT` da `20261222090000`, que é o valor que `job-worker/index.ts:260` entrega pelo enum. Recuperar a grafia morta deixaria uma opção de `alert_type` que nunca casa com `alert_configurations` |
| Descartada sem incorporação | 0 | nenhuma saiu sem incorporação ou recuperação |

### As 4 recuperadas (`20261229200000_recupera_migrations_orfas.sql`)

| Origem | O que faz | Verificação |
|---|---|---|
| `20261201140000_status_history_guard` | CHECK `lalamove_status_history_status_vocabulary` (NOT VALID) — a coluna virou `text` em `20261122120100:55-64` e ficou sem vocabulário | Postgres descartável: aceita `ON_GOING`, rejeita `PIXELADO`; 2ª aplicação idempotente |
| `20261201150000_lalamove_orders_status_transition_guard` | trigger `trg_guard_order_status_transition` — estado final imutável e não-regressão da ordem dos estados | Postgres descartável: bloqueia `ON_GOING→PENDING` e `CANCELLED→ON_GOING`; permite reenvio idêntico, avanço e cancelamento de estado vivo |
| `20261224120000_alert_driver_opt_out` | `alert_type += DRIVER_OPT_OUT` | teste: valor válido do enum |
| `20261226153000_alert_type_mensageria_operacional` | `alert_type += ` os 5 `MESSAGING_*` | teste: os 5 valores válidos |

O bloco `opted_out` foi removido do arquivo depois que o job `Deno Contract Tests` reprovou
(`alert_type sem entrada em ALERT_TYPES: DRIVER_OPTED_OUT`): o guarda `job-worker/alert-types.test.ts`
varre todas as migrations e exige que cada valor de `alert_type` exista em `ALERT_TYPES`; como a `main`
usa `DRIVER_OPT_OUT`, o valor duplicado seria um enum morto. No lugar do bloco ficou o comentário com
o motivo. `deno test --allow-all job-worker/` → **67 passed / 0 failed**.

`check-migrations-least-privilege` OK (a única `SECURITY DEFINER` do trigger não é exposta);
`check-crons-deduplicados` e `check-fk-autoria` verdes; migration aplicada 2× no descartável sem erro.

### Arquivos recuperados ajustados para as guardas atuais da `main`

Código recuperado de ref antiga entra desatualizado em relação às guardas que a `main` ganhou depois.
Dois guardas reprovaram o código do `SwipeableApprovalCard` e foram corrigidos no arquivo, não relaxados:

| Guarda | Reprovação | Correção no arquivo recuperado |
|---|---|---|
| `src/__tests__/a11y-estatica.test.ts` (etapas 129/130/131) | `text-[10px]` em 3 pontos (rótulos de estatística e badges de risco) | trocado por `text-xs` (12 px), o mínimo da guarda |
| `src/__tests__/perf-img-lazy.test.ts` (etapa 502) | `<img>` da foto do motorista sem `width`/`height`/`loading`/`decoding` | `width={48} height={48} loading="lazy" decoding="async"` |

`performance-budget.json` → `total-assets` subiu de 2030 para 2036 KB. Motivo medido, não presumido:
o CI da PR mediu **2033,6 KB gzip** (build local: 2027,9 KB) com `circuitBreaker`, `SwipeableApprovalCard`
e `useOfflineStorage` de volta; a folga anterior era 1 KB de medição + 0,5 KB de ruído, insuficiente para
os ~4 KB de código recuperado. Teto = 2033,6 + 1 + 0,5. É afrouxamento de guarda de CI, registrado aqui
de propósito: quem revisar deve confirmar que 4 KB é o custo real das funcionalidades devolvidas.

### Por que `status_history_guard` é seguro apesar do CHECK

A migration órfã foi escrita contra o problema de eventos "sem mudança de status" gravando
`'ON_GOING'` de preenchimento. Esse problema **já foi corrigido na `main` por outro caminho**:
`lalamove-webhook/index.ts:979` tem o comentário literal "Etapa 130: status REAL do pedido — este
evento nao muda estado" e grava `podStatusAtual`/`codeStatusAtual`/`editStatusAtual` em vez de
`ON_GOING`. O CHECK entra como rede de proteção para quem escrever por fora.

O único valor fora do vocabulário é `DRIVER_CHANGED`, gravado por `lalamove-api/index.ts:1293`.
Ele está na lista do CHECK (`:44`), então não quebra — conferido linha a linha nos quatro
escritores de `lalamove_status_history` na `main`.

## Módulos de edge órfãos (só nas refs)

Os 8 arquivos de `supabase/functions` que existiam em branch e nunca chegaram à `main`, e o que cada um virou. Nenhum símbolo exportado por eles existe na `main` com o mesmo nome; a pergunta foi se a **funcionalidade** ficou.

| Arquivo órfão | Linhas | Situação | Evidência na `main` |
|---|---|---|---|
| `_shared/order-status.ts` | 52 | **recuperado e ligado** | ver abaixo |
| `check-driver-alerts/rule-config.ts` | 53 | superado | `check-driver-alerts/index.ts:134` `pickAlertRuleRows` + `:144-146` `is_enabled !== false` |
| `evaluate-driver/score.ts` | 11 | superado | cálculo inline em `evaluate-driver/index.ts:559-562` (mesmo `Math.min(10, ...)` e `Math.round(x*10)/10`) |
| `lalamove-api/service-type.ts` | 57 | superado | `_shared/vehicleType.ts` (`toVehicleTypeEnum`, `toServiceTypeColumn`), usado em `lalamove-api/index.ts:855` |
| `lalamove-api/resposta-provedor.ts` | 39 | superado | normalização do 204 inline em `lalamove-api/index.ts:1422-1430`, coberta por `cancel-204.test.ts` |
| `test-notification/recipients.ts` | 81 | superado | `test-notification/resolveDestino.ts` (allowlist de destinatário) + `resolveDestino.test.ts` |
| `geo-gateway/_resolver.ts` | 19 | superado | `geo-gateway/resolver.ts` + `resolver.test.ts` |
| `geo-gateway/_types.ts` | 49 | superado | `geo-gateway/providers/types.ts` |

### `_shared/order-status.ts` — o que faltava de verdade

O módulo é o vocabulário de status das etapas 126-130. A migration `20261122120000` acrescentou `QUOTED`, `ASSIGNING_DRIVER` e `DELIVERING` ao enum `order_status` (`:16-18`), mas cada consumidor manteve a lista antiga. Na `main` a Etapa 129 chegou a **um** dos dois sincronizadores do CRM:

- `bitrix24-process-queue/index.ts:214-225` — preserva a etapa quando não há mapeamento (comentário da Etapa 129 e `logger.error`), correto.
- `bitrix24-sync/index.ts:365` — ainda fazia `STAGE_ID: stageMapping?.bitrix_stage_id || "NEW"`, ou seja, `DELIVERING`/`ASSIGNING_DRIVER` voltavam o negócio para a primeira coluna a cada sincronização.
- `_shared/messaging/notify-driver.ts:74` — `ACTIVE_ORDER_STATUSES = ["PENDING","MATCHED","ON_GOING","PICKED_UP"]`, sem os três status novos: o aviso ao motorista nunca saía neles.

Recuperado como `supabase/functions/_shared/order-status-vocabulary.ts` (conteúdo original, cabeçalho de rastreabilidade) e ligado nos dois consumidores: `notify-driver.ts` passa a usar `STATUS_LIVE` e `bitrix24-sync` usa `bitrixStageFor`, que devolve `null` quando não há mapeamento nem padrão conhecido para o chamador não mexer na etapa.

Verificado: `deno check` verde nos três arquivos; `deno test supabase/functions/_shared/messaging/` → 181 passed / 0 failed (inclui os 6 novos casos de `__tests__/orderStatusVocabulary.test.ts`: os três status novos contam como pedido vivo, entram nos gatilhos geo certos, encerrados ficam fora, `bitrixStageFor` preserva etapa com `null` e mapeamento cadastrado vence o padrão); `deno test supabase/functions/bitrix24-spa-sync/` → 17 passed / 0 failed.

## Módulos de `src/` órfãos (só nas refs)

Os 12 arquivos de `src/` que existiam em branch e nunca chegaram à `main`, com a evidência de cada veredito. Critério: o **nome do componente/hook não existe na `main`** nem existe equivalente funcional em outro arquivo.

| Arquivo órfão | Linhas | Situação | Evidência na `main` |
|---|---|---|---|
| `hooks/navigationHistory.ts` + `hooks/NavigationHistoryProvider.tsx` | 41 + 35 | superado | `hooks/navegacaoProviders.tsx:11` `NavigationHistoryProvider`, ligado em `App.tsx:155` e usado por `useNavigationHistory.test.tsx` |
| `hooks/useApprovalActionsEnhanced.ts` | 97 | superado | `ApprovalsPage.tsx:31` usa `useApprovalAchievements` de `useAchievementsSystem.tsx`; o wrapper ainda importava `useApprovalActions` de `usePendingApprovals` (módulo que não existe) e chamava `useAchievementsContext()` fora de escopo |
| `hooks/useGlobalSearch.ts` | 191 | superado | busca é `CommandPaletteEnhanced` (`App.tsx:12,141`), que já agrupa resultado por tipo; um segundo ponto de busca seria regressão de UX |
| `lib/authLockout.ts` | 30 | superado | `login-guard/index.ts:1-15` é a mesma ideia executada no servidor (IP de `x-forwarded-for`, valor do corpo ignorado); `useLoginLockout.ts:60,92` chama a edge |
| `components/debug/AuditReportGenerator.tsx` | 35 | descartado com motivo | o próprio arquivo se declara *placeholder* e o botão faz `alert("PDF generation triggered...")` — não é funcionalidade, é esqueleto de teste de CI |
| `components/ui/hero-metric.tsx` | 293 | descartado com motivo | nenhuma referência a `hero-metric`/`HeroMetric` em nenhuma ref do repositório: componente sem consumidor e sem origem de dados |
| `pages/CacheStatusPage.tsx` | 239 | superado | `pages/CacheMonitoringPage.tsx` já usa `useCacheViews` + `useCachedStats` e tem rota |
| `pages/SystemHealthExpandedPage.tsx` | 322 | superado | `pages/SystemHealthPage.tsx:5` usa `useSystemHealthExpanded` e ocupa `/system-health` (`App.tsx:170`) |
| `components/layout/header/{HeaderNotifications,HeaderSearch,HeaderUser}.tsx` | — | **falso órfão** | esses arquivos existem em `src/components/layout/` na `main`; a ref antiga tinha a estrutura em subpasta `header/` (divisão da etapa 108). Comparar por caminho, não por nome |
| `utils/exportUtils.ts` | 142 | **falso órfão** | o módulo da `main` é `src/lib/exportUtils.ts`, usado por 8 páginas (ex.: `ReportsPage.tsx:2`) |
| `src/components/approvals/SwipeableApprovalCard.tsx`, `src/utils/circuitBreaker.ts`, `src/hooks/useOfflineStorage.ts` | — | recuperados | PR #1013 (mergeado na `main` por `84cb1cc6`) |

Os únicos testes órfãos que apontavam para módulos **existentes** na `main` (`useLalamoveQuota.test.ts`, `useMapSettings.test.ts`, `useAlertSettings.test.ts`, `permissionKey.test.ts`, `PermissionsPage.test.ts`) já têm arquivo equivalente em `__tests__/` na `main`; os demais (`useAnalyticsData.test.ts`, `useJobQueue.test.ts`, `privilegedRoutesMfa.test.ts`, `errorMonitoring.test.ts`, `accessibility.spec.ts`) importam apenas caminhos inexistentes.

## Órfãos dentro da `main` (varredura de 14/12)

Arquivos que já estão na `main` mas não têm consumidor. Pela regra de que "sem consumidor não é
obsolescência", cada um foi aberto e classificado.

| Arquivo | Situação | Decisão |
|---|---|---|
| `hooks/useAchievementsSystem.tsx` (`AchievementPoints`) | **estava ligado pela metade**: `AchievementsProvider` montado em `App.tsx:135`, conquistas desbloqueadas em `ApprovalsPage.tsx:141-176`, mas o placar de pontos nunca era renderizado | **ligado** na PR #1018 (`<AchievementPoints />` no cabeçalho de `ApprovalsPage`, com o mock do teste de estados) |
| `components/ui/chart.tsx` | zero importações de `ui/chart`; as 10 telas com recharts (`TelemetryCharts`, `AnalyticsDashboardPage`, `SLODashboardPage`, `RateLimitDashboardPage`, `LalamoveQuotaPage`…) montam `ResponsiveContainer` direto | **mantido**: é o wrapper shadcn (`ChartContainer`) sem uso. Migrar 10 telas é refactor de escopo próprio, não desta recuperação — registrado aqui para não voltar a aparecer como "arquivo morto" |
| `components/ui/hero-metric.tsx` | nenhuma referência em nenhuma ref | descartado com motivo (ver tabela acima) |

## Testes de edge órfãos (só nas refs)

12 arquivos de teste de `supabase/functions` que nunca chegaram à `main`. Foi rodado cada um contra o código atual (copiado para o diretório de origem como `__orfao__*.test.ts`, rodado com `deno test --allow-read --allow-env --allow-net` e removido em seguida). Falhar aqui não significa perda: significa que o teste exige um **nome de variável ou de função** que a `main` resolveu de outro jeito. O que importa é se a propriedade que ele protege existe.

| Teste órfão | Resultado | Propriedade que ele protege | Situação na `main` |
|---|---|---|---|
| `evaluate-driver/persistencia.test.ts` | 2 falhas | `saveEvaluation` confere `error` antes de logar sucesso; updates de risco conferem `error` | atendida: `evaluate-driver/index.ts:698-704` (erro antes do log), `:588-589` (`driverUpdateError` **lança**), `:619-621` (`queueError`), `:635-647` (`approvalAlertError`) |
| `check-driver-alerts/limiares.test.ts` | 2 falhas | limiar da tela vence o padrão da tabela; a linha de regra é sempre a mesma | atendida: `index.ts:41-48` (`warning_minutes`/`critical_minutes` com `DEFAULT_STOPPED_*`), `_shared/alert-rule.ts` (`ALERT_RULE_CHANNEL = "in_app"`) |
| `check-driver-alerts/rule-config.test.ts` | falha | regra do alerta não é sobrescrita por linha de outro canal | atendida: `_shared/alert-rule.ts` é o mesmo módulo, com o canal `in_app` como precedência |
| `evaluate-driver/score.test.ts` | falha | bônus da regra soma integral e o score para em 10 | atendida: `evaluate-driver/index.ts:559-562` |
| `lalamove-api/service-type.test.ts` | falha | `serviceType` nunca vira valor fora do enum/CHECK | atendida: `_shared/vehicleType.ts` (`toVehicleTypeEnum`, `toServiceTypeColumn`), usado em `index.ts:855` |
| `lalamove-api/no-content-status.test.ts` | falha | 204 do provedor não vira 500 depois do efeito | atendida: `lalamove-api/index.ts:1422-1430` + `cancel-204.test.ts` |
| `lalamove-api/vehicleType.test.ts` | 1 ok / 1 falha | derivação moto/carro/van/caminhão | atendida: `_shared/vehicleType.ts:43` (`toVehicleTypeEnum`) |
| `_shared/order-status.test.ts` | falha | vocabulário único de status | **era perda real**: recuperado em `_shared/order-status-vocabulary.ts` e ligado nos dois consumidores (ver seção anterior) |
| `new-device-alert/ordem-cliente.test.ts` | 1 ok / 1 falha | sem `RESEND_API_KEY` a requisição inválida responde 422, não 500 | atendida: `new-device-alert/index.ts:56` valida antes, `:66-80` devolve 503 declarado antes de construir o cliente (`:82`) |
| `lalamove-webhook/podPreserve.test.ts` | 3 ok | POD preservado na atualização de status | atendida (o teste passa contra a `main`) |
| `check-driver-alerts/liveOrder.test.ts` | 2 ok | alerta só em pedido vivo | atendida (o teste passa contra a `main`) |
| `lalamove-gateway/rateLimit.test.ts` | erro de tipo | rate limit do gateway | não portável como está: importa `./index.ts` da edge e o tipo do `deno test` da versão corrente não fecha |

Nenhum desses testes foi portado: os dois que passam (`podPreserve`, `liveOrder`) são guardas de fonte e o CI só roda arquivos de edge listados explicitamente em `.github/workflows/ci.yml` — incluí-los é mudança de workflow, que pela regra do dono vai em PR própria.

## Cobertura da varredura: 487 arquivos só nas refs

Fechamento da varredura. A lista de partida compara **todo blob existente em qualquer ref** com o que está na `main` (`git rev-list --objects --all`, filtrando só blobs, contra `git ls-tree -r origin/main`): **2.259 arquivos nas refs, 487 fora da `main`**. Dessas 487, as pastas abaixo somam 400 e cada uma tem veredito; as 87 restantes são as já registradas nas seções anteriores (módulos de edge, módulos de `src`, testes, migrations).

| Grupo | Arquivos | Veredito |
|---|---|---|
| `docs/contexto/*` | 300 | snapshot automático de contexto (gerado por script, `scripts/ai-context`); não é código, a `main` tem a pasta viva em `docs/` |
| `supabase/functions/*` | 35 | seções "Módulos de edge órfãos" e "Testes de edge órfãos" |
| `supabase/migrations/*` | 34 | 26 já presentes, 4 recuperadas na migration `20261229200000`, 1 superada (registrada acima), 2 são desta PR e da #1017 |
| `src/hooks/*` | 16 | seção "Módulos de `src/` órfãos" + testes abaixo |
| `src/lib/*` | 9 | abaixo |
| `src/components/*` | 7 | `SwipeableApprovalCard` recuperado nesta PR; `Header*` são falsos órfãos (vivem em `src/components/layout/`); `GlobalSearchAdvanced`, `AuditReportGenerator` e `hero-metric` com motivo registrado |
| `src/utils/*` | 4 | `circuitBreaker` recuperado nesta PR; `exportUtils` é falso órfão (vive em `src/lib/`) |
| `src/pages/*` | 4 | `CacheStatusPage` e `SystemHealthExpandedPage` superados; `PermissionsPage.test.ts` abaixo |
| demais `src/*` | 6 | abaixo |
| `supabase/tests/*` | 2 | `retry_job.test.sql` está na #1016; `geo_trigger.test.sql` é a versão anterior de `supabase/tests/geo_functions.test.sql` (a `main` evoluiu o arquivo) |
| raiz do repo (`lalamove_*`, `.env`, `_tmp_*`, `bun.lock`, `.impeccable/`) | 26 | documentação e levantamento da fase inicial do projeto, fora do repo desde então; `.env` **nunca** entra (segredo); `_tmp_*.json` são rascunhos de sessão de outro agente |

### Decisões desta rodada

| Arquivo órfão | Veredito | Evidência |
|---|---|---|
| `src/lib/guardianSignals.ts` (+ teste) | superado | `ordersTable/config.ts:54-77` (`buildOpenAlertsByOrder` + `getGuardianAlert`) usa o alerta aberto do pedido, que é o que o órfão pedia; `__tests__/OrdersTable.test.tsx:92-121` cobre |
| `src/lib/orderExportRows.ts` (+ teste) | superado | `OrdersPage.tsx:138-171` (Etapa 193) exporta o filtro inteiro com as mesmas colunas em PT-BR, CSV e XLSX |
| `src/lib/pontualidade.ts` (+ teste) | superado | `src/lib/onTimeRate.ts:1-60` é a fonte única, com `unmeasured` e `rate: null`; testes em `useSLAMetrics`, `useDashboardStats` e `advancedReports/resumos` |
| `src/hooks/sloCalculo.ts` (+ teste) | superado | `useSLOMetrics.ts:154-174` (`availabilityPercent`/`failureRatePercent` com `Math.min`) + `useSLOAvailability.test.ts` — mesma correção de disponibilidade negativa |
| `src/hooks/useEstadoChaveEmail.ts` (+ teste) | recuperado na **#1017** | a branch `claude/feat-aviso-chave-email-261214-2000` traz o hook, o teste, o painel de Segurança e a migration que cria `alertas_email_sem_chave()` |
| `src/pages/PermissionsPage.test.ts` | **portado em parte** | era o `permissionKey.test.ts` da `main` mais um caso: o separador `-` do UUID não pode ser o separador da chave. Esse caso foi trazido para `src/lib/permissionKey.test.ts` (6 testes verdes) |
| `src/services/errorMonitoring.test.ts` | superado | `errorMonitoring.ts:92-96` já exige `session.access_token` antes de gravar; o teste ainda espera o caminho REST direto (`/rest/v1/runtime_error_logs`), que hoje é a RPC `upsert_runtime_error` |
| `src/__tests__/accessibility.spec.ts` | superado | `e2e/a11y.e2e.ts` (Etapa 134) faz axe em 6 telas com `@axe-core/playwright`, que é a dependência instalada; o órfão usava `axe-playwright`, que não está no `package.json` |
| `src/__tests__/improvements-validation.test.tsx` | descartado com motivo | reimplementa as funções **dentro do próprio teste** (`getQueryClient`, `hasRequiredRole`) e testa as cópias, não o código do app — não protege nada |
| `docs/REPORT_AUDITORIA_ENTERPRISE.md` | não portado | relatório de 14/05/2026 com status que já não corresponde ao código (diz MFA parcial, hoje há `mfa_sessions_auditoria` e `privilegedRoutesMfa`); os pendentes que lista são app mobile e chat, fora deste repositório |
| testes órfãos de hooks com import quebrado (`useAlertSettings`, `useAnalyticsData`, `useLalamoveQuota`, `useMapSettings`, `useOfflineStorage`, `permissionKey`, `privilegedRoutesMfa`) | testes de módulos que não existem na `main` | cada um cobre um módulo da sua seção de origem; onde o módulo foi superado, o teste também — e onde foi recuperado (`useOfflineStorage`), o teste veio junto |
