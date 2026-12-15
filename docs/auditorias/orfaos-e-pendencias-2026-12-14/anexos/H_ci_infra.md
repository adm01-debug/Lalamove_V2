# Auditoria H — CI/CD e infraestrutura (Lalamove V2)

- Data: 05/12/2026 · HEAD auditado: `9de05fa` (main local) · modo: **somente leitura** (nada editado, nenhum commit, sem acesso ao banco nem à API do GitHub — `github-settings-guard.mjs` recebeu 401).
- Cruzamento com `docs/auditorias/PENDENCIAS_DOCS_X_REALIDADE_2026-12-05.md`: cada achado traz o título da pendência quando coincide; vazio = achado novo.
- Guardas rodados localmente nesta auditoria (exit code real): `workflow-invariants` 0 · `check-workflow-pins` **1** · `render-workflow-docs --check` 0 · `gerar-matriz-edge-tabela --check` **1** · `check-test-inventory` 0 · `check-quarantine` 0 · `check-repo-secrets` 0 · `check-edge-error-exposure` 0 · `check-pr-workflow-secrets` 0 · `scripts/docs/verificar-docs-realtime.mjs` **1** (265 citações quebradas) · `scripts/db-audit/check-realtime-subscriptions.mjs` 0 · `check-remocoes-destrutivas` 2 (exige catálogo do banco) · `bundle-budget`/`check-bundle-secrets` não rodam sem `dist/`.

## Inventário rápido

| Workflow | Gatilho | Jobs | Secrets |
|---|---|---|---|
| `ci.yml` | push main/develop, PR→main | 11 jobs: lint-and-typecheck, test, e2e, build, guard-agents-md, security, contract-tests, sql-geo-tests, edge-integration-tests (só main), geo-sql-tests, geo-trigger-sql-tests | `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` |
| `deploy-edges.yml` | push main em `supabase/functions/**`/config.toml; dispatch | deploy (todas as edges) + smoke geo-gateway | `SUPABASE_ACCESS_TOKEN`, `SUPABASE_SECRET_KEY`, `VITE_SUPABASE_URL` |
| `apply-migrations.yml` | só dispatch | apply via Management API | `SUPABASE_ACCESS_TOKEN` |
| `migrations-pendentes.yml` | push main em migrations; dispatch | compara repo→ledger, abre issue | `SUPABASE_ACCESS_TOKEN`, `GITHUB_TOKEN` |
| `contexto.yml` | push main, cron horário (min 3), dispatch | gate, codigo, banco, regras, publicar | `SUPABASE_DB_URL`, `github.token` |
| `inventario-estado-semanal.yml` | seg 09:37 UTC; dispatch | gerar + PR | `SUPABASE_ACCESS_TOKEN` |

`continue-on-error`: só `contexto.yml:171` (graphify, opcional — aceitável). Jobs que nunca rodam em PR: `edge-integration-tests` (`ci.yml:294`). Skips silenciosos (verde com aviso): `contexto.yml:139-143` (gerar.mjs ausente — hoje existe), `:262-268` (sem `SUPABASE_DB_URL`), `inventario-estado-semanal.yml:73-76` (sem token).

Edges: 28 pastas em `supabase/functions/` (sem `_shared`), 16 blocos `[functions.*]` em `supabase/config.toml`. Fora do config: bitrix24-process-queue, check-driver-alerts, check-external-api, escalate-alerts, evaluate-driver, external-companies, external-db-bridge, new-device-alert, passkey-login, rotate-tokens, test-notification, zapp-callback. Nenhum bloco do config aponta para pasta inexistente.

Guards de `scripts/ci/` (exceto `*.unit.mjs`, que rodam todos em `ci.yml:113`): ligados na CI só `check-agents-md-integrity` (:111), `check-test-inventory` (:129, :256), `lint-ratchet` (:136), `check-quarantine` (:138), `check-repo-secrets` (:159). Os outros 24 `.mjs` não aparecem em nenhum workflow (grep).

E2E (`e2e/*.e2e.ts`, 27 casos): o job `e2e` (`ci.yml:52-78`) não injeta `LOVABLE_BROWSER_SUPABASE_*` (lido em `e2e/helpers/auth.ts:19-20`), então 9 casos são sempre pulados na CI — autocomplete (2, `:50`), livemap-route (3, `:44`), new-order-autocomplete (1, `:64`), mfa (1, `:29`), rbac (2, `:63`, `:77`). Rodam só os anônimos (rbac 10, password-reset 5, login-lockout 2, mfa 1).

---

## Achados

### 1. [alta] 12 das 28 edges fora do `config.toml`: o deploy da CI as publica com `verify_jwt` padrão (true) — implementado_com_falha
- Evidência: `supabase/config.toml` tem 16 `[functions.*]` (linhas 6-102); `deploy-edges.yml:55` roda `supabase functions deploy --yes` sem nome = todas as pastas; `docs/EDGE_DEPLOY_PIPELINE.md:13-15` diz que o config é a fonte de verdade do `verify_jwt`. Ficam atrás de JWT: `zapp-callback` (webhook externo autenticado por HMAC, `zapp-callback/index.ts:4-5`) e `passkey-login` (chamado por navegador anônimo, `src/hooks/useWebAuthn.ts:224,247`; com chave publicável não-JWT o gateway devolve 401 — NÃO VERIFICADO o formato da chave em produção). A pendência DT-04 registra produção com `verify_jwt=false` em check-driver-alerts, escalate-alerts, bitrix24-process-queue, evaluate-driver e new-device-alert: o estado real depende de quem publicou por último (Lovable ou CI) e o próximo run do `deploy-edges` muda isso sem PR que diga.
- Falta: bloco explícito para as 12 no `config.toml` (decisão por edge) + guarda na CI que reprove pasta de edge sem bloco. Relacionadas (não iguais): "Edge zapp-callback autenticada por HMAC" (MSG-096) e "Três edges públicas sem autenticação em produção" (DT-04).
- Já catalogado: — (novo)

### 2. [media] `deploy-edges.yml` promete health check por edge e só testa o geo-gateway; secret do smoke não documentado — implementado_com_falha
- Evidência: `deploy-edges.yml:3` ("cada edge alterada foi publicada … e respondeu ao health check") × `:55` (publica todas) e `:64-87` (smoke só em `geo-gateway` `provider-status`). `:39` usa `secrets.SUPABASE_SECRET_KEY`; `docs/EDGE_DEPLOY_PIPELINE.md:17-21` lista só `SUPABASE_ACCESS_TOKEN` como pré-requisito e `:10` mostra o comando sem `--yes`; `docs/agentes/github-ci.md:39` lista 3 secrets (só `VITE_*`) enquanto os workflows usam 6 (`SUPABASE_ACCESS_TOKEN`, `SUPABASE_SECRET_KEY`, `SUPABASE_DB_URL`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `GITHUB_TOKEN`). `:41` usa `actions/checkout@v4` e `:30` `ubuntu-latest` (os demais usam v7/24.04).
- Falta: corrigir o bloco `# docs:` (todas as edges; smoke só do gateway) ou acrescentar ping por edge; documentar os secrets reais em EDGE_DEPLOY_PIPELINE.md e github-ci.md.
- Já catalogado: — (novo)

### 3. [media] Deploy das edges roda em paralelo à CI (contrato vermelho não impede publicar) — implementado_com_falha
- Evidência: `deploy-edges.yml:16-22` dispara em `push` na main, sem `workflow_run`/`needs` do `ci.yml`.
- Já catalogado: "O deploy das edges em produção não depende da CI: contract test vermelho não impede o deploy"

### 4. [media] `apply-migrations.yml`: input padrão reaplica 3 migrations antigas sem checar o ledger; sem environment protegido; ledger best-effort — implementado_com_falha
- Evidência: `apply-migrations.yml:20` default `files` = três migrations geo de 22/11 e `:24` `dry_run` default `false` — um dispatch "Run workflow" sem editar reexecuta DDL já aplicado (o passo `:51-78` não consulta o ledger antes; só o INSERT usa `ON CONFLICT DO NOTHING`). Sem `environment:` com aprovação (github-ci.md:37: environments sem protection rule) — qualquer pessoa/agente com write dispara DDL em produção. `:77` falha de ledger vira só `::warning` (DDL aplicado e não registrado → `migrations-pendentes` acusa como pendente → risco de reaplicar). `:86-91` verificação final fixa em objetos geo, inútil para outras migrations. Injeção via `${{ github.event.inputs.files }}` em `:55`/`:83` já é a QA-279.
- Falta: default vazio + `dry_run: true`; pular versão já presente no ledger; `environment: production` com revisor; ledger obrigatório; validar nomes (QA-279).
- Já catalogado: — (novo; a parte de injeção é "O workflow_dispatch do apply-migrations.yml interpola o input direto no bash, com o token de produção no ambiente")

### 5. [media] `migrations-pendentes.yml` só olha repo→ledger e só avisa — parcial
- Evidência: `migrations-pendentes.yml:48-53` procura cada arquivo do repo no ledger; versão que está só no ledger (3 hoje, ver MIG-SUPERSEDED) ou DDL aplicado fora de migration não é detectado. Não bloqueia merge (`:8-13` "é só o alarme"); o gate está na PR #737, aberta.
- Falta: comparar nos dois sentidos e decidir o gate (PR #737).
- Já catalogado: — (parcial em "Protocolo de apply de migrations e gate de migration pendente bloqueando o merge (PR #737)" e "Repo × ledger: 3 versões só no ledger …")

### 6. [alta] Harness SQL da CI testa versão superada do trigger `geo_evaluate_tracking` — implementado_com_falha
- Evidência: `supabase/tests/run.sh:48` `ETA = '20261122131000_geo_eta_delay.sql'` e `:59` extrai dali o `geo_evaluate_tracking`; a definição vigente é a de `supabase/migrations/20261128230000_geo_evaluate_tracking_notify_delivery.sql:13`. O job `geo-trigger-sql-tests` é ainda mais antigo: `ci.yml:375-381` recorta `20261122130100_geo_foundation.sql` por faixas de linha (`277,341 347,387 389,533`). Os dois jobs ficam verdes sobre código que não é o de produção. A pendência QA-225 indica 20261122131000 como "vigente" — está errada.
- Falta: extrair sempre a última `CREATE OR REPLACE FUNCTION public.geo_evaluate_tracking` das migrations (por ordem de nome), nos dois jobs.
- Já catalogado: "Jobs SQL do CI recortam a migration por faixas de linha fixas" (com correção da versão vigente)

### 7. [alta] E2E obrigatório pula todo fluxo autenticado na CI (9 de 27 casos) — parcial
- Evidência: ver inventário acima; `ci.yml:66-71` só passa `VITE_SUPABASE_*`.
- Já catalogado: "E2E obrigatório não exercita RBAC/MFA: injetar sessão autenticada no CI"

### 8. [alta] Guardas de segredo e ratchets de qualidade existem e não rodam na CI — nao_implementado
- Evidência: `check-bundle-secrets`, `check-e2e-artifact-secrets`, `check-edge-error-exposure`, `check-pr-workflow-secrets`, `typecheck-ratchet`, `implicit-any-ratchet`, `bundle-budget`, `a11y-button-name-ratchet`, `check-i18n-parity` — 0 ocorrências em `.github/workflows/*.yml`. Os três primeiros/quarto passam hoje localmente (exit 0).
- Já catalogado: "Ligar na CI os guardas de segredo, ratchets de qualidade e perímetro/workflow (PR #729)"

### 9. [media] Guardas estruturais, de perímetro, de banco e de docs só têm o teste unitário na CI — nao_implementado
- Evidência: `ci.yml:113` roda `node --test scripts/ci/*.unit.mjs` e `:120-127` as suítes de `db-audit`, `lib`, `qa`, `ui-audit`, `vercel` — testam os guardas com fixtures, nunca contra o repo. Sem passo próprio em workflow nenhum: `render-workflow-docs --check`, `workflow-invariants`, `check-workflow-pins-resolvem`, `github-settings-guard` (baseline de branch protection), `vercel-env-baseline` (secrets proibidos na Vercel), `redigir-relatorio` (o `playwright-report` sobe em `ci.yml:72-78` sem redação), `marcador-specs` + `issue-rotativa` (alerta de E2E), `actions-kpi` (alimentaria as colunas vazias "Custo/sem" e "Falha (7 d)" de `docs/ci/README.md:9-16`), `commit-msg-lint` (PR com título `infra(` passa), `branch-podaveis`, `fila-merge`, `bump-toolchain`; `scripts/db-audit/check-migration-drift.mjs`, `check-realtime-subscriptions.mjs`, `check-screen-permission-db-guards.mjs`, `supabase-usage-guard.mjs`, `check-remocoes-destrutivas.mjs`, `check-grants-fresh.mjs`, `check-manifest-fresh.mjs`; `scripts/docs/verificar-docs-realtime.mjs` (exit 1 hoje: 265 `arquivo:linha` quebrados em `docs/`). `scripts/ci/README.md:42-56` lista os passos a ligar.
- Falta: job `guards` com os que não exigem rede/secret (render, invariants, docs-realtime, realtime-subscriptions, commit-msg do título da PR, redigir antes do upload); os de API (github-settings, vercel-env, actions-kpi) em workflow agendado com token de leitura.
- Já catalogado: — (novo; só se sobrepõe à PR #729 na parte de perímetro/workflow, cujo conteúdo exato não foi lido)

### 10. [media] `performance-budget.json` existe e nunca é aplicado — nao_implementado
- Evidência: `performance-budget.json:1-21` (na raiz, não em `scripts/ci/` como diz a pendência); `bundle-budget.mjs` sem chamada em workflow nem em `package.json`; `vercel.json` não define `buildCommand`.
- Já catalogado: "Orçamento/monitoramento do tamanho do bundle na CI"

### 11. [media] `check-workflow-pins.mjs` reprova a main hoje — implementado_com_falha
- Evidência: exit 1 local; refs mutáveis em `ci.yml` (todas as `@v7`/`@v2`), `deploy-edges.yml:41,43`, `apply-migrations.yml:41`, `migrations-pendentes.yml:37`; fora da allowlist: `supabase/setup-cli` (`deploy-edges.yml:43`) e `peter-evans/create-pull-request` (`inventario-estado-semanal.yml:94`).
- Já catalogado: "Fixar as 24 GitHub Actions por SHA e respeitar a allowlist"

### 12. [baixa] `docs/ci/MATRIZ_EDGE_TABELA.md` desatualizada (o `--check` falha hoje) — implementado_com_falha
- Evidência: `node scripts/ci/gerar-matriz-edge-tabela.mjs --check` → exit 1 ("desatualizado"); a pendência QA-161 registra exit 0 — regrediu sem nenhum gate perceber.
- Já catalogado: "Artefatos gerados e commitados desatualizados; geradores sem --check na CI (B-006)"

### 13. [media] `docs/agentes/github-ci.md` descreve um CI que não existe — implementado_com_falha
- Evidência: `:59` "Há 5 arquivos" (são 6; falta `migrations-pendentes.yml`); `:76` contract-tests = 2 arquivos (são 13 + diretórios + glob, `ci.yml:177-254`); `:82` security `--audit-level=critical` (é `high --omit=dev`, `ci.yml:154`) e `:113-114` diz que security não é required, contradizendo `:82`; `:83` job `deploy` (não existe); `:39` 3 secrets (os workflows usam 6); `:32/:34/:45` 10 required × `AGENTS.md` 7 × `:86` 7; `:115` `develop` não existe no remoto, mas segue no gatilho (`ci.yml:10`).
- Já catalogado: "github-ci.md descreve workflows/jobs/required errados"

### 14. [baixa] Bloco `# docs:` do `ci.yml` ainda promete deploy — implementado_com_falha
- Evidência: `ci.yml:3` "na main roda também … o deploy" e `:14-15` (concurrency justificado pelo deploy); não há job `deploy`. O `render-workflow-docs --check` passa porque confere só a sincronia texto↔README, não a verdade.
- Já catalogado: "Job deploy do ci.yml só imprimia uma frase"

### 15. [baixa] `contexto.yml` e READMEs com premissas falsas — implementado_com_falha
- Evidência: `contexto.yml:11` nome "(10 min)" com cron horário (`:48`); `:10` e `:133-143` dizem que `scripts/ai-context/gerar.mjs` não existe — existe (`scripts/ai-context/gerar.mjs`, + `gerar.unit.mjs`), então o "nao-e-bug codigo-pulado" (`docs/ci/README.md:72`) é obsoleto; `:22-23` "a main deste repo não tem branch protection" e `:416` "a main deste repo não tem vercel.json" — há `vercel.json` na raiz e branch protection ativa (`github-ci.md:32`). `scripts/supabase_snapshot/README.md:21,24` repete "a cada 10 min" e "sem branch protection". Se `SUPABASE_DB_URL` existe no repo: NÃO VERIFICADO (não consta em `github-ci.md:39`); sem ele o job `banco` sai verde 24×/dia sem coletar (`contexto.yml:262-268`).
- Já catalogado: "Comentário do workflow de contexto diz 'a cada 10 min'; agendamento é horário" (só a parte do "10 min")

### 16. [baixa] `scripts/ci/README.md` contradiz a CI atual — implementado_com_falha
- Evidência: `:14-17` "Nenhum destes guardas está ligado ao ci.yml" (falso: `ci.yml:111,113,129,136,138`); `:66-68` "o playwright.config.ts … não ignora" a quarentena (falso: `playwright.config.ts:19` `testIgnore: specsEmQuarentena(quarentena)`); `:89-90` "a main deste repo não tem branch protection nem required check" (falso); `:100-106` promete documentar os ratchets/segredos "depois".
- Já catalogado: — (novo)

### 17. [media] Teste de I/O das edges na main fica vermelho e não espera o deploy — implementado_com_falha
- Evidência: `ci.yml:288-314` roda contra produção, `if` só main (`:294`), sem esperar `deploy-edges`; fora dos required.
- Já catalogado: "Jobs de teste de banco fora dos required e integração não espera o deploy das edges" (ver também "CI da main vermelha enquanto o AGENTS.md afirma que está verde")

### 18. [baixa] `contract-tests` roda cada teste Deno duas vezes e em Deno 1.x — implementado_com_falha
- Evidência: arquivos listados em `ci.yml:179-192` e diretórios de `:196-242` são reexecutados pelo glob de `:249-254` (que pega todo `supabase/functions/**/*.test.ts`, com `--no-check`); `check-test-inventory` roda em `:129` e de novo em `:256`. `deno-version: v1.x` (`ci.yml:170`, `.github/toolchain.json`) enquanto o Edge Runtime do Supabase roda Deno 2 (versão do runtime NÃO VERIFICADA neste projeto). Sem `deno check`/`deno lint` (QA-119).
- Falta: manter só o glob (ou só a lista); alinhar a versão do Deno ao runtime.
- Já catalogado: — (novo; a parte de typecheck é "Typecheck/lint das edges (deno check/lint) na CI")

### 19. [media] Node do CI (22) diferente do Vercel (24.x) — implementado_com_falha
- Evidência: `ci.yml:28` e `.github/toolchain.json` `"node": "22"`; `docs/agentes/deploy.md:12` Vercel `24.x` e `:86` lista o alinhamento como pendente; `github-ci.md:111-112` atribui a isso a queda de um deploy anterior. Configuração atual do projeto Vercel: NÃO VERIFICADO.
- Já catalogado: — (novo)

### 20. [baixa] Makefile e scripts de deploy legados contradizem o pipeline — codigo_morto
- Evidência: `Makefile:28-29` `make test` roda só `npm run build`; `Makefile:38-39` `make deploy` → `scripts/deploy.sh:35` `git push origin main` (proibido pelo AGENTS.md e recusado pela branch protection; não publica edge nem migration); `scripts/deploy-gateway.ps1:12` publica `lalamove-gateway` com `--no-verify-jwt`, contra `config.toml:68-69` (`verify_jwt = true`); `Makefile:25-26` `supabase logs` (existência do subcomando no CLI 3.x: NÃO VERIFICADO); `scripts/health-check.sh` usa porta 5173 (o dev server do projeto é 8080, `playwright.config.ts:12`).
- Falta: apagar ou reescrever o Makefile (test = vitest/tsc; deploy = dispatch do workflow) e remover `deploy-gateway.ps1`/`deploy.sh`.
- Já catalogado: — (novo)

### 21. [baixa] Artefatos de CI/infra do Bitrix24 — candidato_descomissionamento
- Evidência: testes no required `Deno Contract Tests` (`ci.yml:184` `_shared/bitrix24-token.test.ts`, `:188` `bitrix24-process-queue/concurrency.test.ts`, e `_shared/bitrix24-domain.test.ts` pelo glob `:249-254`); `config.toml:76-79` `[functions.bitrix24-sync]`; `bitrix24-process-queue` publicada pelo `deploy-edges` sem bloco no config. Decisão do dono (28/11/2026): Bitrix24 sai do ecossistema.
- Falta: na remoção das edges, tirar os testes do `ci.yml`, o bloco do `config.toml` e excluir as funções do projeto (o `deploy-edges` não apaga função removida do repo). Manter o padrão de webhook em `check-repo-secrets.mjs:33` e a lista proibida de `vercel-env-baseline.json` até revogar as credenciais.
- Já catalogado: — (novo)

### 22. [baixa] PR automática do inventário semanal nasce sem CI — implementado_com_falha
- Evidência: `inventario-estado-semanal.yml:19-23` e `:112-116` (contorno: fechar e reabrir).
- Já catalogado: "A PR automática do inventário semanal nasce sem CI e não tem como ser mergeada"

### 23. [media] CSP só em Report-Only no Vercel — parcial
- Evidência: `vercel.json:19` `Content-Security-Policy-Report-Only`; `:15` `X-XSS-Protection` (obsoleto).
- Já catalogado: "Headers de segurança e cache no Vercel"
