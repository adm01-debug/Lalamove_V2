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

## Veredito

**Nenhuma branch contém trabalho de agente que não esteja na `main`.** As
exclusões listadas são remoções deliberadas de código morto ou de risco,
cobertas por PRs revisados.

As branches não foram apagadas por esta sessão. Apagá-las é uma decisão de
higiene separada e reversível (o GitHub mantém o SHA acessível por um tempo),
mas o conteúdo já está íntegro na `main`.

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
| `useOfflineStorage.ts` | parcial — bloqueado por dependência | Único dos cinco que exige pacote novo: `import { openDB, IDBPDatabase } from 'idb'` (`useOfflineStorage.ts:2`), ausente do `package.json`. Fila offline de mutações (`approve`/`reject`/`dismiss`/`update` com retries) é funcionalidade de campo, não experimento: recuperar do ref `arquivo/2026-12-03/automation-inventario-estado` e ligar exige decisão explícita de dependência. |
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
