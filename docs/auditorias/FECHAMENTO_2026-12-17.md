# Fechamento 17/12/2026 — o que a sessão fechou, o que continua aberto

Base: `main` em `dcff432c` (17/12, 14:0x UTC). Complementa
[`orfaos-2026-12-17/FECHAMENTO.md`](orfaos-2026-12-17/FECHAMENTO.md), que trata só dos órfãos.
Toda afirmação abaixo tem comando, id de run ou consulta real; sem isso está **NÃO VERIFICADO**.

## Fechado nesta sessão

| Item | Evidência |
|---|---|
| 29 PRs mergeadas na sessão, incluindo as duas causas-raiz de 17/12 | #1338 (versão de migration duplicada), #1330 (health check das edges), #1339 (edge `evaluate-driver` fora do ar), #1340 (`fetch-depth` do health check), #1310 (`deno check` das edges no CI), #1341 (baseline de least privilege), #1331 (auditoria de ações administrativas) |
| `evaluate-driver` voltou a responder | `curl -X OPTIONS .../functions/v1/evaluate-driver` → **HTTP 200** (era 503 por marcador de conflito commitado na #1329) |
| Todas as 38 edges compilam | `deno check` das 38 `index.ts` sobre `origin/main` → **exit 0**, nenhum `TS####` |
| Repositório e produção reconciliados nas migrations | repo **320** arquivos = ledger **320** = produção **320**; `no repo e NAO em producao: []`, `em producao e NAO no repo: []` |
| `admin_assign_user_role` fechada para `anon` | `REVOKE ALL ... FROM PUBLIC, anon` aplicado em produção; medido via Management API: `anon_pode=false`, `authenticated=true` (antes e depois) |
| `auditar_decisao_da_fila` fechada para `anon` | Idem: `anon_pode` passou de **true** para **false** |
| Baseline de least privilege em dia | `node scripts/ci/check-migrations-least-privilege.mjs` → `OK: nenhuma SECURITY DEFINER nova exposta a anon nas migrations` (#1341) |
| Inventário de worktrees zerado | 21 worktrees removidas; sobrou só a do repositório. Todas as branches obsoletas tagueadas em `arquivo/20261217/*` antes de sumir do disco |

## Como cada branch/worktree foi descartada (regra "byte a byte")

Nenhuma foi apagada por "parecer velha". Cada uma passou por três provas:

1. `git cherry origin/main` — quantos commits da branch ainda não estão na main.
2. `git archive origin/main` + `cmp`/`diff` arquivo por arquivo — o que a branch entregava existe
   igual na main? (`MISSING` = não existe; `DIFERE` = existe mas mais novo na main).
3. Se sobrar algo fora da main: a branch vive na tag `arquivo/20261217/<nome>` no GitHub.

Resultado aplicado:

- **Já 100% na main** (cherry = 0 commits fora): `mot1315` (`DriverEditDialog` — `git diff` arquivo
  por arquivo contra a main = **0 linhas**, incluindo o teste `DriverEditDialog.test.tsx`),
  `afe06`, `banco9`, `digest`, `prazo841`, `fixconflito`, `afe20`, `rb_fixemailha`, `rb_fixmfanob`,
  `rb_fixg01poli`.
- **Obsoletas, conteúdo preservado em tag**: `dupver`, `relat1326`, `j02`, `rbea7ce1`, `g10`,
  `rb42994c`, `afe10`, `backfill`, `f9`, `ledger1335` — todas ficaram para trás da main em
  dezenas de arquivos (a main só é maior) e não têm PR aberta.
- **Fechada com prova**: #1337. `git diff origin/main:supabase/migrations-ledger.txt origin/bot/ledger-migrations:supabase/migrations-ledger.txt`
  = **`-20270109140000`** — se mergeasse, apagaria uma migration do ledger. A migration órfã que ela
  resgatava já está na main desde a #1313.

## Continua aberto (e por quê)

| Item | Estado | O que falta |
|---|---|---|
| A8 — `useOfflineSettings` | **fechado** | Mesma funcao que DT-28: o gate de silencio lia a hora em 12h enquanto o seletor grava 24h (03:00 passava por 22h-07h), e tipo sem entrada contava como ligado. Agora usa `isInQuietHours()` e `isTypeEnabled()`. PR #1344. |
| A9 — `get-driver` | **sem pendencia** | Reclassificado: a rota tem gate de papel (`PAPEIS_POR_ACAO` com `get-driver: ['viewer']`, `index.ts:1125`) e o app a usa pelo gateway (`lalamove-gateway/route.ts:104`). Os dois motivos do bloqueio — sem chamador e quota paga — nao valem hoje. |
| DT-28 — notificações offline | **fechado** | `showNotification` passou a entregar por `registration.showNotification` (funciona com o app em segundo plano); a fila paralela em `caches.open(...)` que nenhum dreno lia virou `OfflineSyncManager.enqueue`, na fila unica do IndexedDB. PR #1343. Web Push real (VAPID + tabela de subscriptions) continua decisao do dono e nao foi construido. |
| 22 configurações de alerta sem destino | **aguarda o dono** | `public.alert_configurations` sem WhatsApp/e-mail; o alerta crítico não chega a ninguém |
| Rotação `LALOVE_API_KEY` / `API_SECRET` | **aguarda o dono** | Chaves estavam expostas quando o repositório era público |
| Deploy da Vercel | **bloqueado** | `Deployment was blocked` por cobrança do time `promo-brindes-2027`; o GitHub recebe o código, produção não |

## Não verificado

- Comportamento das telas em produção: os deploys da Vercel não sobem (bloqueio de cobrança), então
  nada foi aberto em produção nesta sessão. O que foi medido contra produção foi HTTP das edges e SQL.
- `check_login_lockout_v2` segue executável por `anon` (2 sobrecargas). É proposital: `useLoginLockout`
  e `login-guard` a chamam antes do login, quando não existe sessão autenticada.
- Única função `SECURITY DEFINER` exposta a `anon` em produção, segundo a consulta a `pg_proc`.
