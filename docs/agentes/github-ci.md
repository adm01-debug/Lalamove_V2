# GitHub (perímetro, CI, workflows) — referência para agentes

Ler quando mexer em branch protection, settings do repo, `.github/workflows/`, ou quando um merge ou um
workflow falhar de forma estranha.

## Escrita no GitHub

- Repo `adm01-debug/Lalamove_V2` (grafia canônica), branch `main`, **público** — nunca credencial ou dado
  pessoal em commit, PR, issue ou log.
- **Escrita: preferir o MCP `GITHUB - MCP - FOREVER`** (`github_push_files`). O MCP padrão do GitHub
  retorna 403 em write nos repos `adm01-debug`. `github_push_files` sobrescreve o arquivo — mande o
  conteúdo integral com apenas a mudança semântica e confira depois que o remoto bate com o que você
  testou; aceita `files` e `delete` no mesmo commit (1 commit atômico).
- `git push`/`gh` só quando **este** repo está entre as fontes autorizadas da sessão (em sessão de nuvem,
  o cabeçalho da sessão lista o escopo). Fora disso o proxy devolve 403 — use o MCP.
- Para listar PRs abertas com os arquivos que tocam em uma chamada só, use `github_graphql`
  (`pullRequests(states:OPEN){ nodes { number headRefName files { nodes { path } } } }`):
  `github_list_pull_requests` devolve o repositório inteiro em cada nó e estoura o contexto.
- Commits: `<tipo>(<escopo>): <assunto>` com assunto ≥ 10 caracteres e sem ponto final; tipos aceitos por
  `scripts/ci/commit-msg-lint.mjs`: `feat fix docs style refactor perf test build ci chore security
  revert`. `infra` existe só como tipo de **branch** (`claude/infra-...`); no commit use `ci:` ou `chore:`.
  Os hooks versionados em `.githooks/` (`pre-commit` com `check-repo-secrets.mjs` +
  `scripts/pre-commit-secrets.sh`; `commit-msg` com `commit-msg-lint.mjs`) são ligados pelo `prepare`
  do `npm install` (`scripts/ci/install-git-hooks.mjs` grava `core.hooksPath=.githooks`). Sem instalar
  as dependências, rode à mão: `node scripts/ci/commit-msg-lint.mjs .git/COMMIT_EDITMSG`.

## Perímetro do GitHub — estado canônico (lido em 2026-11-08, HEAD `924454e`)

**Regra:** qualquer mudança nos campos abaixo atualiza **esta tabela** no mesmo PR.

| Campo | Estado canônico | Lido por |
|---|---|---|
| Visibilidade | **público**; `has_issues` e `has_wiki` ligados, `has_discussions` desligado | `github_get_repo` |
| Branch protection em `main` | **ativa**: `required_status_checks` com 10 contexts (lista na linha seguinte), `enforce_admins=true`, `required_approving_review_count=0` (merge sem aprovacao humana), `allow_force_pushes=false`, `allow_deletions=false` | `gh api repos/:owner/:repo/branches/main/protection` |
| Rulesets | **nenhum** (`[]`) — toda a protecao vem da branch protection acima, nao de ruleset | `gh api repos/:owner/:repo/rulesets` |
| Required status checks | **10**, todos obrigatorios: `lint-and-typecheck`, `test`, `build`, `security`, `Deno Contract Tests`, `E2E (Playwright)`, `Guarda AGENTS.md / docs/agentes`, `SQL Geo Trigger Tests`, `Geo geometry SQL tests`, `Geo trigger SQL tests` (etapa 112). Required vermelho = merge recusado (HTTP 405). `Deno Edge Function I/O Integration Tests` **nao** esta na lista | `gh api .../branches/main/protection` |
| Merge | `allow_squash_merge=true` · `allow_merge_commit=true` · `allow_rebase_merge=true` · `allow_auto_merge=**false**` · `delete_branch_on_merge=**false**` · `allow_update_branch=false` | `github_get_repo` |
| Squash | `squash_merge_commit_title=COMMIT_OR_PR_TITLE` · `squash_merge_commit_message=COMMIT_MESSAGES` | `github_get_repo` |
| Environments | **3**: `copilot` · `Preview` · `Production` — todos sem protection rule e sem política de branch | `github_list_environments` |
| Actions | `enabled=true` · `allowed_actions=**all**` · `sha_pinning_required=**false**` | `github_get_actions_permissions` |
| Secrets de Actions | **14** nomes referenciados pelos workflows (medido em 2026-12-19 com `grep -rhoE 'secrets\.[A-Z0-9_]+' .github/workflows/`): front (3) `VITE_SUPABASE_URL` · `VITE_SUPABASE_PUBLISHABLE_KEY` · `VITE_SUPABASE_PROJECT_ID`; banco (1) `SUPABASE_DB_URL` (backup diário, contexto); edges (2) `SUPABASE_ACCESS_TOKEN` (deploy, migrations, inventário, pendentes) · `SUPABASE_SECRET_KEY` (deploy); E2E autenticado por papel (8) `E2E_{ADMIN,MANAGER,OPERATOR,VIEWER}_{EMAIL,PASSWORD}`. Fora o `GITHUB_TOKEN` automático. `SUPABASE_URL` e `GATEWAY_KEY` **não** são secrets: no `deploy-edges.yml` são o nome interno do job para `VITE_SUPABASE_URL` e `SUPABASE_SECRET_KEY`. | `gh api repos/:owner/:repo/actions/secrets` (nomes) + `grep` nos workflows |
| PRs abertas | **10**, todas do Dependabot (#68–#77), só `package.json` + `package-lock.json` | `github_graphql` |
| `homepage` do repo | `https://lalamove-v2.vercel.app` → **responde `200` em 13/12/2026** e é alias do deploy de produção; a nota anterior ("provavelmente obsoleto") estava errada, ver `docs/agentes/deploy.md` | `github_get_repo` + `curl -I` |

Consequências práticas, não teóricas:

- **Branch protection ativa na `main`**: 10 required checks (a lista completa esta na tabela acima:
  `lint-and-typecheck`, `test`, `build`, `security`, `Deno Contract Tests`, `E2E (Playwright)`,
  `Guarda AGENTS.md / docs/agentes`, `SQL Geo Trigger Tests`, `Geo geometry SQL tests`,
  `Geo trigger SQL tests`) e `enforce_admins` ligado —
  merge com required vermelho e recusado. Auto-merge nao esta habilitado (`gh pr merge --auto` recusado).
  no commit da PR (`github_list_check_runs` / `github_get_run_failure_summary`), sem conflito, escopo comum.
  Dúvida → PR aberta e chame o dono.
- **`delete_branch_on_merge=false`:** depois do squash, apague a branch (`github_delete_branch`).
- **`merge_commit` e `rebase` continuam habilitados**: não use — padrão é squash, para a `main` ficar legível.
- **Push direto em `main` e bloqueado pela branch protection** (10 required checks + `enforce_admins`);
  a regra "nunca commite em `main`" continua valendo.
- O token desta sessão **tem** permissão administrativa de leitura (`permissions.admin=true` em
  `github_get_repo`), então os campos acima são leitura real — não "não verificável".

## Workflows

Há **12** arquivos em `.github/workflows/` (mais os workflows dinâmicos do GitHub: Dependabot,
Dependency Graph, Copilot). Confirmar com `ls .github/workflows/`:

| Workflow | `name:` | Gatilho |
|---|---|---|
| `ci.yml` | `CI/CD` | `push` em `main`/`develop`, `pull_request` para `main` |
| `deploy-edges.yml` | `Deploy Edge Functions` | `push` em `main` quando muda `supabase/functions/**` + `workflow_dispatch` |
| `contexto.yml` | `Contexto para agentes de IA (diário)` | `push` em `main` (paths de contexto), `schedule` e `workflow_dispatch` |
| `inventario-estado-semanal.yml` | `Inventário do estado real (semanal)` | `schedule` + `workflow_dispatch` (abre PR com `inventario/estado/*.json`) |
| `apply-migrations.yml` | `Apply Migrations (manual)` | só `workflow_dispatch` (inputs: `files`) |
| `migrations-pendentes.yml` | `Migrations pendentes (aviso no merge)` | `push` em `main` + `workflow_dispatch` — compara `supabase/migrations/` com o ledger de produção e abre PR com o `migrations-ledger.txt`; **não aplica DDL** |
| `e2e-autenticado.yml` | `E2E autenticado por papel` | `push` em `main` + `workflow_dispatch` — roda o RBAC autenticado, onde o secret `E2E_*` é permitido |
| `backup-diario.yml` | `Backup diario do banco` | `schedule` (diário 05:17 UTC) + `workflow_dispatch` — `pg_dump` de `public` para artefato do GitHub usando `SUPABASE_DB_URL`; sem o secret sai verde com aviso |
| `restore-drill.yml` | `Restore drill mensal` | `schedule` (dia 1, 05:47 UTC) + `workflow_dispatch` — restaura o último artefato `backup-banco` num Postgres descartável e compara contagem por tabela |
| `kpi-actions.yml` | `KPI do GitHub Actions (semanal)` | `schedule` (segunda 08:23 UTC) + `workflow_dispatch` — publica o KPI de uso do Actions no resumo e na issue rotativa `[kpi-actions]` |
| `graphify-diario.yml` | `Grafo do Graphify (diario)` | `schedule` (diário 06:17 UTC) + `workflow_dispatch` — refaz `graphify-out/` e abre PR |
| `avisa-falha.yml` | `Avisa falha de workflow` | `workflow_run` na `main` (CI, deploy de edges, migrations, backup, restore drill, E2E autenticado, contexto) — abre a issue `alerta-ci` mencionando o dono (comenta só quando um job novo falha) e a fecha quando os jobs que falharam rodarem de novo e passarem; job que estoura `timeout-minutes` chega como `cancelled` e é reconhecido pela anotação do check run (concorrência/manual continua ignorado); casa por `name:`, renomeou um vigiado → atualize a lista |

| Job | `name:` | O que roda | Depende de | Required |
|---|---|---|---|---|
| `lint-and-typecheck` | (id) | `npm ci`, `npm run lint`, `npx tsc --noEmit` | — | sim |
| `test` | (id) | `npx vitest run --reporter=verbose` | `lint-and-typecheck` | sim |
| `e2e` | `E2E (Playwright)` | Playwright chromium com `VITE_SUPABASE_*` dos secrets; sobe artifact `playwright-report` | `lint-and-typecheck` | sim |
| `build` | (id) | `npm run build` **uma vez por run** e publica o `dist/` no artifact `dist-build` (retenção de 1 dia), que `guards-qualidade` e `guards-seguranca` baixam | `test`, `contract-tests` | sim |
| `guard-agents-md` | `Guarda AGENTS.md / docs/agentes` | `check-agents-md-integrity`, `render-workflow-docs --check`, `commit-msg-lint` no título do PR, guardas offline do banco (`check-migration-drift`, `check-realtime-subscriptions`, `supabase-usage-guard`), self-test do baseline Vercel, testes unitários da CI e `check-test-inventory` | — | sim |
| `guards-seguranca` | `Guardas de seguranca (bundle, e2e, edge, workflow)` | `check-bundle-secrets`, `check-e2e-artifact-secrets`, `check-edge-error-exposure`, `check-pr-workflow-secrets` | `build` | — |
| `guards-perimetro` | `Guardas de perimetro (pins, invariantes, matriz edge, settings)` | `check-workflow-pins(+resolvem)`, `workflow-invariants`, `gerar-matriz-edge-tabela --check`, `github-settings-guard` | — | não |
| `guards-qualidade` | `Guardas de qualidade (lint, tipos, a11y, i18n, bundle)` | `lint-ratchet`, `typecheck-ratchet`, `implicit-any-ratchet`, `a11y-button-name-ratchet`, `check-i18n-parity`, `bundle-budget`, `check-edge-contracts`, `check-test-inventory` | `build` | — |
| `migrations-gate` | `Migrations da PR ja estao em producao` | confere o `supabase/migrations-ledger.txt` contra os arquivos da PR; nao roda em branch `claude/chore-recupera-migrations-*`, que so traz byte a byte a migration de uma PR ja parada neste mesmo gate | — | não |
| `security` | (id) | `npm audit --audit-level=high --omit=dev`, guardas de credencial e de migrations | — | sim |
| `contract-tests` | `Deno Contract Tests` | `contrato-zapp.mjs` + `deno test --allow-all --no-check` em **todos** os `supabase/functions/**/*.test.ts` (exceto os 2 de integracao, que rodam em `edge-integration-tests`); Deno `v2.x` | — | sim |
| `sql-geo-tests` | `SQL Geo Trigger Tests` | testes SQL de trigger geo contra o banco | — | sim |
| `geo-sql-tests` | `Geo geometry SQL tests` | testes SQL de geometria geo | `lint-and-typecheck` | sim |
| `geo-trigger-sql-tests` | `Geo trigger SQL tests` | testes SQL de trigger geo | `lint-and-typecheck` | sim |
| `edge-integration-tests` | `Deno Edge Function I/O Integration Tests` | `deno test` de I/O **contra as edges implantadas**, só em `refs/heads/main` | `contract-tests` | não |

> **Um build por run.** `guards-qualidade` e `guards-seguranca` rodavam `npm run build` cada um, e o
> `build` tambem: tres builds identicos do mesmo commit. Agora so o `build` compila; o `dist/` sobe como
> artifact `dist-build` (retention-days 1, protegido por `if: !cancelled()`) e os dois guardas o baixam
> antes de rodar `bundle-budget`, `check-bundle-secrets` e `check-sourcemap-publico`. Os tres leem `dist/`
> recursivamente, entao a cobertura e a mesma.

**15 jobs** — os 15 são jobs de verdade; conte com `grep -cE '^  [a-z0-9_-]+:$' .github/workflows/ci.yml` e desconte
`push`/`pull_request` (blocos do `on:`). O job `deploy` foi apagado na PR #725: ele só imprimia
`"Deploy automático via Lovable"` e não implantava nada. Quem entrega código hoje é o `deploy-edges.yml`
(edge functions) e o Vercel/Lovable (front).

Os **10** marcados como required são exatamente os contexts da branch protection (ver tabela acima) —
confirmado por `gh api repos/:owner/:repo/branches/main/protection`.

**Estado do CI na `main` (medido em 2026-11-30): verde no que a branch protection exige.** O ultimo merge
(PR #496, 2026-11-29T01:00Z) passou por 10 required checks. O unico job que ainda falha e
`Deno Edge Function I/O Integration Tests` (`16 passed | 8 failed`, todos em preflight/validacao de
`evaluate-driver` contra as edges **implantadas**, nao contra o codigo do PR) — ele **nao** esta na lista de
required checks. Consequencias para voce:

- **"CI verde" passou a existir**: a branch protection recusa merge com check requerido vermelho (`405`).
  Nao mergeie check requerido vermelho alegando "falha herdada" — nao e mais verdade.
- O `edge-integration-tests` vermelho e **herdado e esperado** ate as edges estarem de fato deployadas com a
  correcao; cite o numero do run na PR, nao trate como bloqueio.
- Qualquer PR que mexa em dependencia ou lockfile continua obrigada a `npm ci` verde localmente (`npm ci` e
  o primeiro passo de `lint-and-typecheck` e `security`).
- O historico de CI quebrado desde 2026-10-03 (`ERESOLVE` no `npm ci`, run `37129323702`) foi resolvido antes
  deste registro; nao use aquele bloco como justificativa.

Armadilhas deste CI:

- **O job `e2e` e o `edge-integration-tests` batem na produção** (secrets do projeto real). Spec ou teste
  de contrato que escreve dado deixa lixo em produção — leia `docs/agentes/banco.md` antes de alterá-los.
- **`npm ci` é obrigatório**: o CI usa `package-lock.json`; lockfile desatualizado derruba os jobs no primeiro
  passo. O `bun.lock` que existe na raiz não é usado pelo CI e diverge do `package.json`.
- **Actions pinadas por SHA** (guardas `check-workflow-pins*`): action nova entra com o SHA completo e a tag
  no comentário. O repo segue com `allowed_actions=all`.
- **Node divergente**: CI em `22`; no Vercel o `engines` `>=22` vence o 24.x do projeto
  (`docs/agentes/deploy.md`). Build que passa no CI pode falhar no deploy.
- `npm audit --audit-level=high --omit=dev` sem `continue-on-error`: aviso novo em dependência de produção
  reprova o job `security`, que **é required check**, mesmo sem relação com o seu diff.
- `develop` aparece no gatilho e **não existe** no remoto: `github_list_branches` devolve 25 branches e
  nenhuma é `develop`. O remoto carrega lixo de sessões antigas — `master` (parada em `b4d7a5d`), quatro
  `lovable-sync-*`, seis `fix/*`, `chore/deps-batch-2026-09`, `deps/all-bumps-consolidated`,
  `claude/auditoria-tecnica-sistema-4g42vd` e as 10 do Dependabot. Branch alheia é **somente leitura**:
  não rebase, não force-push, não apague sem ordem do dono.

## Guards que você pode rodar antes do PR

- `node scripts/ci/check-agents-md-integrity.mjs` — exige as seções obrigatórias do `AGENTS.md` e barra o
  conjunto `AGENTS.md` + `CLAUDE.md` + `docs/agentes/*.md` encolher mais de 30% (ou qualquer arquivo
  vigiado encolher mais de 50%) em relação à base. Base por variável: `CLAUDE_MD_BASE=origin/main`.
- `node scripts/ci/commit-msg-lint.mjs <arquivo-de-mensagem>` — Conventional Commits do repo.
- `node --test scripts/ci/*.unit.mjs` — teste dos próprios guards (o número de casos muda; quem conta é o próprio comando).
- `npx tsc --noEmit -p tsconfig.app.json`, `npx eslint <arquivos>`, `npx vitest run <caminho>` — o que o
  job `lint-and-typecheck`/`test` vai rodar de novo no CI.

Os dois guards ligados ao CI: `check-agents-md-integrity.mjs` já roda em **todo PR** no job
`guard-agents-md` e é **required check** (barra o merge); `commit-msg-lint.mjs` só roda local/hook.

## Fechar PR sem merge: a prova exigida

Fechar uma PR "porque o conteúdo já está na `main`" só vale com prova, uma PR de cada vez,
gravada no corpo da PR que fecha. A prova é o **reverse-apply**:

```bash
MB=$(git merge-base <sha-da-pr> origin/main)
git diff "$MB" <sha-da-pr> > /tmp/pr.diff
git apply --check --reverse /tmp/pr.diff   # retorno 0 = o conteúdo ESTÁ na main
```

- **Retorno 0** → dá para desfazer o diff, logo o conteúdo já está na `main` e a PR pode ser fechada, citando
  o comando e o resultado no corpo.
- **Retorno diferente de 0** → a `main` **não** tem o conteúdo, ou ele foi reescrito lá. A PR **não** pode ser
  fechada só com isso: leia o diff linha a linha e resgate em branch nova o que faltar.
- **Diff vazio** → a PR não mudava nada; fechar apontando isso.

Caso especial — **DDL**: reverse-apply nunca prova nada sobre o banco. Para migration, a prova é a consulta
ao objeto real em produção (`pg_constraint`, `pg_proc`, `pg_indexes`, coluna), citada com o resultado.

Histórico: o fechamento em massa de 03/12/2026 usou uma prova que não demonstrava nada e passou 79 PRs pela
lista sem essa checagem. A reconferência de 17/12/2026 provou que, das 79, 78 tinham o conteúdo na `main` e
a #550 estava em produção. Ver `docs/auditorias/orfaos-e-pendencias-2026-12-14/itens.csv`, item 13.
