# Deploy (Vercel + Lovable) — referência para agentes

Ler quando for confirmar um deploy, mexer em env var, domínio ou deploy de edge function.
Tudo abaixo foi lido em 2026-11-08 (HEAD `924454e`) pelo MCP `Vercel` e pelo MCP `GITHUB - MCP - FOREVER`.

## Front

| O que | Valor |
|---|---|
| Projeto Vercel | `lalamove-v2` · `prj_RNi6mWRC2uXguu4HqiWhliR9Xhzv` |
| Team | `promo-brindes-2027` · `team_MhzzrRgj5WOTw9VgJ1lmV9HD` |
| Framework / Node / região | `vite` · **24.x** · `iad1` |
| Domínios de produção | `lalamove-v2.vercel.app`, `lalamove-v2-juca1.vercel.app` e `lalamove-v2-git-main-juca1.vercel.app` — os três são alias do **mesmo** deploy de produção (`dpl_5Rh9kCvk2tPjqBsf46xt1c5fxuWx`) |
| Proteção | `ssoProtection = all_except_custom_domains` (todo `*.vercel.app` pede login no Vercel) · sem password protection |
| Origem dos deploys | Git (integração GitHub): `source: "git"` com `githubOrg/githubRepo = adm01-debug/Lalamove_V2`; environments `Preview` e `Production` existem no GitHub |
| Produção servindo hoje | `dpl_5Rh9kCvk2tPjqBsf46xt1c5fxuWx` · `target: production` · `readyState: READY` · `main` no commit **`9e04fd9`** ("Merge PR #58"), de meados de setembro/2026 |
| Builds depois disso | **voltaram a construir**: o PR #496 foi mergeado em 2026-11-29T01:00Z e o Vercel ficou verde no CI. O congelamento em `9e04fd9` (builds quebrando no `npm install`/`module_not_found`, `dpl_Edp7k3SL8Xrn5Vq6RWbYWJzpPz4M`, 2026-10-08) era estado de 08/11. **O alias de producao depois desse merge e NAO VERIFICADO nesta sessao** (o token nao le `list_deployments` nem `inspect`); confirme com `npx vercel ls lalamove-v2` ou no painel |
| `homepage` no GitHub | `https://lalamove-v2.vercel.app` — confere: é alias do deploy de produção acima |

## Dois status Vercel por commit (um deles é legado)

Em todo commit de `main` aparecem **dois** status de Vercel, e isso confunde:

| Status | Projeto | Resultado |
|---|---|---|
| `Vercel – lalamove-v2` | `prj_RNi6mWRC2uXguu4HqiWhliR9Xhzv` (team `promo-brindes-2027`) — **serve a produção**: dono do domínio `lalamove-v2.vercel.app` | `success` na `main` |
| `Vercel – lalamove-v2-pro` | `prj_u03AHcOrQeO7nf3oZk9pVOngGCcE` (mesmo team) — parado: `live: false`, deploys `CANCELED` | ignorado |

Medido em 12/12/2026 no commit `db357528` (`gh api .../commits/<sha>/status`): `lalamove-v2-pro` = `success`,
`lalamove-v2` = `failure`. O domínio `https://lalamove-v2.vercel.app` respondeu `200` no mesmo momento, então
**a falha do `lalamove-v2` não afeta produção** e não é um dos 10 required checks da branch protection —
mergear não depende dele. Para parar o ruído, o dono precisa remover a integração GitHub do projeto
`lalamove-v2` na conta `tipromos-projects` (ação de painel, não de código).

**Atualizado em 23/12/2026 (MCP `Vercel`, `list_project_domains` + `list_deployments`):** a medição de 12/12 acima
inverteu os papéis. O domínio oficial `lalamove-v2.vercel.app` pertence ao projeto `lalamove-v2`, que publicou a
`main` em produção (`dpl_41eqc1Bs7xeucUxVPmacHwxSNd5T`, commit `3f7dbaf`, READY). O `lalamove-v2-pro` só tem
`lalamove-v2-pro.vercel.app`, está com `live: false` e cancela os deploys; o último deploy de produção dele que ficou READY
é de 21/12 (`f176f86`). **Não pause nem desconecte o `lalamove-v2`**: isso tira o sistema do ar. Para confirmar deploy,
use `list_deployments` com `projectId=prj_RNi6mWRC2uXguu4HqiWhliR9Xhzv` e `sha=<commit>`.

**Limite de evidência (não é configuração errada):** com o token desta sessão,
`mcp__Vercel__list_deployments` responde **403**, `get_project` com `teamId` explícito responde **404**
(sem `teamId` funciona) e `list_deployment_events` (log de build) responde **404**. O proxy de saída da
sessão também **bloqueia** `https://lalamove-v2*.vercel.app` e `https://lalamove-guardian.lovable.app`
(`connect_rejected`). Então: o deploy de produção e o erro de build acima vêm de `get_deployment`
(por id e por hostname), mas **o log de build e o histórico completo de deploys ficam `NÃO VERIFICADO`** —
a causa exata do `npm install` falhando só sai no painel do Vercel ou por `npx vercel inspect <dpl> --logs`.
Para confirmar **o que foi construido**, use `github_list_workflow_runs?branch=main` (o run do merge) e
`github_get_run_failure_summary` quando vermelho; o `deploy` do `ci.yml` so imprime uma linha e **nao implanta
nada**. Para confirmar **o que esta no ar**, painel do Vercel ou `npx vercel ls lalamove-v2` ? `get_deployment`
por id/hostname esta fora do escopo do token.

## Lovable

O repo nasceu na Lovable e ainda carrega a dependência (`lovable-tagger` em `vite.config.ts`,
`@lovable.dev/cloud-auth-js` e `src/integrations/lovable/index.ts`, branches `lovable-sync-*` no remoto).
`docs/DEPLOYMENT.md` descreve a produção como `https://lalamove-guardian.lovable.app` com auto-deploy e
migrations aplicadas pela Lovable, e o job `deploy` do `.github/workflows/ci.yml` só imprime
O doc antigo nunca foi retificado. **Hoje quem constroi o front e a Vercel a partir do GitHub**; a Lovable
so aparece como dependencia de build (`lovable-tagger`) e no historico de branches. Antes de afirmar onde um
merge sobe, confirme no painel do Vercel — nao repita o doc.

## Edge functions

- **O deploy e automatico desde que `.github/workflows/deploy-edges.yml` existe.** Em `push` para `main`
  filtrado por `paths` (`supabase/functions/**` e `supabase/config.toml`), o workflow roda
  `supabase functions deploy` com `supabase/setup-cli` pinado por SHA (tag `v1.7.3`) e o secret
  `SUPABASE_ACCESS_TOKEN`. **Merge em `main` que toque `supabase/functions/**` publica em producao** —
  nao e um passo manual.
  - `workflow_dispatch` tambem esta habilitado, para reimplantar sem novo commit.
  - Antes e depois de publicar, o run faz health check (OPTIONS) das edges afetadas desde o ultimo run
    verde (`scripts/ci/edges-afetadas.mjs`: pasta, import de `_shared` ou de outra edge, bloco do
    `config.toml`; no `workflow_dispatch`, todas). Falhou a publicacao, republica as afetadas do ultimo
    SHA verde; falhou o health check, so as que respondiam antes e pararam. O run fica vermelho; function
    nova nao tem para onde voltar. A volta nao desfaz migration nem a `main`.
    Smoke test vermelho do `geo-gateway` republica so o `geo-gateway`, e so se ele estiver afetado.
  - Edge que ja nao respondia antes do deploy e continua sem responder gera so um aviso (`::warning::`)
    no run: nao e republicada e nao segura o SHA verde. Olhe os avisos.
  - O workflow le `supabase/config.toml`. Declarar ali uma funcao que nao existe em
    `supabase/functions/` **derruba o deploy inteiro** — ver o aviso em `supabase/config.toml` perto do
    fim do arquivo, antes de acrescentar entrada nova.
- Editar `supabase/functions/**` sem querer publicar: mude o arquivo em PR; so o merge na `main` dispara.
- O job `edge-integration-tests` (só em `refs/heads/main`) chama as funções **implantadas**: se a função
  do repo não foi implantada, ele testa a versão antiga e passa — "verde" ali não prova deploy. A prova de
  deploy e o run do `deploy-edges.yml` concluído para o commit, mais a resposta de `functions_ping`.
- Migration de banco **nao** sobe junto com a edge: ela depende de `.github/workflows/apply-migrations.yml`
  (ver secao de migrations em `banco.md`). Edge nova que le coluna nova precisa da migration aplicada
  antes, senao falha em runtime com coluna inexistente.

## Rollback

Três peças, três caminhos. O detalhe operacional completo está em `docs/DEPLOYMENT.md` > Rollback; aqui
fica o que muda a decisão do agente.

| Peça | Como volta | O que NÃO volta |
|---|---|---|
| Front (Vercel) | `npx vercel rollback <url-do-deploy-anterior>` ou painel > Deployments > `⋯` > Promote to Production no build antigo | nada — o código da `main` continua o novo |
| Edge functions | automático se o deploy falhar (afetadas) ou se o health check falhar (só as que pararam de responder), do último SHA verde; senão `git revert <sha>` + push em `main` | publicar um SHA antigo sem revert, fora desse caso, exige `SUPABASE_ACCESS_TOKEN` local e é manual |
| Migration | **não tem rollback**: escreva outra migration que desfaça o DDL e aplique por `apply-migrations.yml` | o ledger (`schema_migrations`) não apaga a versão aplicada |

- `git revert` restaura código, **não** desfaz migration aplicada nem deploy já promovido. Depois do
  revert, confirme os três: run de `deploy-edges.yml` verde, Vercel promovido, ledger sem surpresa.
- Rollback de front **não** reverte edge publicada — são gatilhos separados (tabela em
  `docs/DEPLOYMENT.md` > Deploy Process).

## Regras de env var no Vercel

- **Nunca** chave de servidor: este front é SPA estático, não há serverless neste projeto.
- **Nunca** `POSTGRES_*`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_SECRET_KEY` ou `SUPABASE_JWT_SECRET`.
- Vars `VITE_*` entram no bundle e são **públicas** — nunca segredo com prefixo `VITE_`.
- Só duas vars são lidas pelo build: `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY`
  (`src/integrations/supabase/client.ts:6-7`), ambas presentes em `production` + `preview`.

### Pendências de Vercel (ação no dashboard, com o dono)

Estado atual: **19 env vars em `production`**, 17 delas criadas pela integração Supabase
(`configurationId: icfg_l6F3AhnOcvXqyj1eMSD7Jpxb`) e **nenhuma lida pelo código**:

1. Segredos de servidor que não têm uso aqui e viram superfície de vazamento:
   `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_SECRET_KEY`, `SUPABASE_JWT_SECRET`, `POSTGRES_URL`,
   `POSTGRES_PRISMA_URL`, `POSTGRES_URL_NON_POOLING`, `POSTGRES_PASSWORD`, `POSTGRES_USER`,
   `POSTGRES_HOST`, `POSTGRES_DATABASE`.
2. Vars de framework errado (sobra de template Next.js): `NEXT_PUBLIC_SUPABASE_URL`,
   `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, além de `SUPABASE_URL`,
   `SUPABASE_ANON_KEY`, `SUPABASE_PUBLISHABLE_KEY`.
3. ~~Build do Vercel quebrado desde `9e04fd9`~~ — **histórico, resolvido**. O build voltou a funcionar
   (PR #496, 2026-11-29T01:00Z, Vercel verde no CI), como já diz a tabela no topo deste arquivo. O que
   bloqueia deploy hoje é **cobrança**, não compilação: as PRs e a `main` reprovam em
   "Deployment was blocked" no time `promo-brindes-2027`. Sem isso resolvido, nenhum merge em `main`
   chega à produção — é ação no painel da Vercel, com o dono.
4. Alinhar o Node do CI (22) com o do Vercel (24.x) e corrigir `docs/DEPLOYMENT.md`, que ainda aponta a
   produção para a Lovable.
