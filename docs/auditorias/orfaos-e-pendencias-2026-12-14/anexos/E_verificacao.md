# Verificação independente — docs/auditorias/PENDENCIAS_DOCS_X_REALIDADE_2026-12-05.md

Revisor: subagente, somente leitura. HEAD local = origin/main = `9de05fa` (05/12/2026 11:36 UTC, a própria PR #773 da auditoria).
Clone raso (50 commits), sem acesso ao banco de produção. "NV" = NÃO VERIFICÁVEL (sem acesso ao banco/produção).

## 0. Achado estrutural (afeta a confiança em toda a lista)

- A evidência da auditoria foi colhida contra `main @891b607` (o próprio item AUD-FECHAMENTO-3WAY diz isso; 891b607 = 04/12 22:45 BRT).
  Entre 891b607 e 9de05fa entraram **31 commits / ~30 PRs mergeadas** (`git log --oneline 891b607..9de05fa | wc -l` → 31),
  várias delas fechando itens da lista. A auditoria foi mergeada sem reconferir contra o próprio HEAD.
- Os textos de "Evidência" estão **truncados em ~400 caracteres**, às vezes no meio da frase (ex.: linha 352, QA-105, termina em
  "VERIFICADOR: A main avançou: o commit 147677"). Parte do raciocínio se perdeu no arquivo.
- As contagens por seção batem: implementado_errado 57 (1 crítica, 12 altas), iniciado_abandonado 25 (6 altas), parcial 179 (19 altas, 99 médias).

## 1. Verificação item a item (44 itens: 13 + 6 + 25)

### implementado_errado — crítica/alta (13)

| ID | Veredito | Evidência própria |
|---|---|---|
| QA-003 repo público | PARCIALMENTE | `gh api repos/adm01-debug/Lalamove_V2 --jq '.visibility,.private'` → `public` / `false`; AGENTS.md:70 diz "**privado**". "Credenciais pk_prod_/sk_prod_ no histórico": NÃO VERIFICADO (clone raso; a própria auditoria cita de 2ª mão "segundo o 05-PROGRESSO"). |
| QA-126/129 lalamove_status + Bitrix "NEW" | PARCIALMENTE | Confirmado: webhook passa `lalamove_status` só como metadata (lalamove-webhook/index.ts:774) e `applyOrderStatusUpdate` grava só `status`/`updated_at` (orderStatusUpdate.ts:85); a definição mais nova de `geo_evaluate_tracking` no repo (20261128230000:147 e :166) tem `('ON_GOING','MATCHED','ASSIGNING_DRIVER')` e `('PICKED_UP','ON_GOING')`, sem PENDING/DELIVERING; e `COALESCE(o.lalamove_status, o.status_enum)` em :54. **Refutado**: "Bitrix24 sempre em NEW" — corrigido pela PR #762 (963801e, mergeada 05/12 10:43 UTC): bitrix24-process-queue/index.ts:207-217 não usa mais fallback "NEW" + migration 20261207090000. PR #537 fechada sem merge: confirmado. "0 de 50" em produção: NV. |
| QA-286 login state.from | CONFIRMADO | AppLayout.tsx:298 `<Navigate to="/auth" replace />` sem state; AppLayout envolve as rotas (App.tsx:153), então redireciona antes do ProtectedRoute.tsx:82 (que passa state). AuthPage.tsx:24 cálculo inline; `resolveRedirectFrom` só é usado pelo teste src/lib/__tests__/authRedirect.test.ts. #700 mergeada, #714 mergeada (confirmado via gh api). |
| QA-218 cron Bitrix24 | CONFIRMADO (repo) | Só 6 `cron.schedule` nas migrations (bitrix24_rotate_tokens_hourly, escalate-unacknowledged-alerts, geo-cache-prune, geo-jobs-refresh, lalamove_uapi_token_refresh_hourly, process-job-queue); nenhum chama bitrix24-process-queue. Único disparo: src/pages/Bitrix24Page.tsx:25. "18 jobs em cron.job", "0 linhas": NV. |
| P-15 get_pending_escalations | CONFIRMADO (parte do repo) | 20261121193000_fix_escalation_pipeline.sql:48-58 tem a janela de 24 h e exigência de destinatário; nenhuma migration posterior redefine a função (20261203230000 só a cita em comentário). Divergência com pg_get_functiondef da produção: NV. |
| AI-B19 webhook síncrono | CONFIRMADO | fetch síncrono a send-notification (lalamove-webhook/index.ts:572) e evaluate-driver (:702-709) antes de responder; nenhum `job_queue` no webhook. Linhas citadas deslocaram (596-605 → 702). |
| QA-061 process_job_queue | CONFIRMADO (repo) | Definição mais nova 20261123160000_job_queue_processing_log.sql:85-91: CTE `stale` faz `CASE WHEN attempts >= max_attempts ... ELSE 'PENDING'` sem incrementar. `grep 'attempts + 1'` só em 20251226000003, 20251226010000, 20261122120200 — bate. #473 fechada sem merge: confirmado. pg_proc: NV. |
| QA-086 CI vermelha × AGENTS.md | CONFIRMADO | AGENTS.md:87-88 "verde desde 21/11/2026"; #622 mergeada, #497 não. Situação pior que a descrita: ver seção 3. |
| MSG-096 zapp-callback verify_jwt | CONFIRMADO (repo) | supabase/config.toml não tem `[functions.zapp-callback]` (só 16 blocos; lalamove-webhook:52-53 tem verify_jwt=false). Estado em produção: NV. Ressalva: deploy-edges.yml faz `supabase functions deploy` de tudo lendo o config.toml a cada push em supabase/functions/**; a lista do run 188 mostra zapp-callback na **v34** (auditoria cita v32) — o verify_jwt real hoje precisa ser relido. |
| AI-B20 anti-replay 5 min | CONFIRMADO | lalamove-webhook/index.ts:133 `WEBHOOK_MAX_AGE_MS = 5*60*1000`; :359-380 frescor obrigatório → 409 REPLAY_REJECTED. (O código justifica a escolha em comentário; é trade-off, não bug acidental.) |
| AI-B9 refresh-token sem papel | CONFIRMADO | lalamove-uapi/index.ts:1077 bulk-import com requireRole admin; `case 'refresh-token'` (:1087-1110) sem checagem; não há gate geral antes do switch (:915-930 só exige sessão UAPI ativa). |
| DT-04 três edges sem auth | CONFIRMADO (código) | `grep requireRole|Authorization|401|403|isServiceRole|getUser` em check-driver-alerts, escalate-alerts e bitrix24-process-queue/index.ts → 0 ocorrências; nenhuma no config.toml. verify_jwt=false em produção: NV (mesma ressalva do MSG-096: deploy automático com default verify_jwt=true). |
| AUD-FECHAMENTO-3WAY | CONFIRMADO | gh api: 117 PRs fechadas sem merge não-Dependabot (bate); 83 fechadas sem merge em 03/12 (79 não-Dependabot; "cerca de 90"). Amostra de 10 PRs (#473 #519 #530 #540 #502 #452 #453 #539 #533 #503): `git apply --check --reverse` falha em 10/10 contra o HEAD. |

### iniciado_abandonado — alta (6)

| ID | Veredito | Evidência |
|---|---|---|
| QA-027 E2E sem sessão | CONFIRMADO | e2e/helpers/auth.ts:19-20; test.skip em rbac.e2e.ts:63,77 e mfa.e2e.ts:29,38; `grep -E 'E2E_|storageState|SESSION' ci.yml` → 0. #440 não mergeada. **PR aberta #745** (etapa 027). |
| QA-091 score de risco | CONFIRMADO | evaluate-driver/index.ts:265-266 `Math.min(10, totalScore / factors.length)`. |
| QA-092 tolerância ETA | **REFUTADO** | Resolvido pela PR #743 (f5ccac8, mergeada 05/12 04:09 UTC, antes da auditoria): job-worker/index.ts:801-832 lê `geo_defaults.late_tolerance_min` (default 15) para `thresholdMin`. |
| QA-122 aprovação atômica | CONFIRMADO | src/hooks/useApprovalActions.ts:124,167,207,239 gravam status/reviewed_at/decision_notes, sem reviewed_by; updates separados (fila :27-31, drivers :127,168,208). **PR aberta #763** (etapa 122). |
| QA-147 fallback WhatsApp→SMS | CONFIRMADO | `shouldFallback|resolveChannels|applyQuietHours|suppressionReason` fora de testes só em _shared/messaging/router.ts:132,172,254,328; mensageria.md:97-110 "Não está no ar" (linhas deslocadas); nada em docs/pendencias/. |
| AI-1.7 bitrix24_spa_sync | CONFIRMADO | `bitrix24_spa_sync` só em src/integrations/supabase/types.ts e migration 20261122120100; nenhuma edge usa; não existe edge bitrix24-spa-sync. |

### parcial — amostra de 25 (19 altas + 6 médias)

| ID | Veredito | Evidência |
|---|---|---|
| QA-074 sync periódico | CONFIRMADO | lalamove-api/index.ts:476 usa mapLalamoveStatus; nenhum cron de sync nas migrations. Contagens (37 presos): NV. |
| QA-095 usage_ratio 0,9% | **REFUTADO** | Resolvido pela PR #741 (mergeada 05/12 03:15 UTC): LalamoveQuotaPage.tsx:294 `(r.usage_ratio * 100).toFixed(1)%`; useLalamoveQuota.ts:152-155 multiplica a média por 100. A auditoria até lista PR-741 nos ids, mas a evidência é anterior a ela. |
| FE-006 CSP | CONFIRMADO | vercel.json:19 Content-Security-Policy-Report-Only; `<script>` inline em index.html:42; onload inline das fontes :75-76. |
| AI-B8 dono do token UAPI | CONFIRMADO | lalamove-token-refresh/index.ts:318-328 (proxy ainda presente, :39-41); lalamove-uapi/index.ts:211-225 (getActiveToken renova e grava em lalamove_uapi_sessions). |
| QA-017 audit_log_insert | CONFIRMADO (repo) | 20261126190000_audit_log_policies_restritas.sql:33-36 `FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid())`; único produtor é geo-admin/index.ts:124. Produção: NV. |
| QA-094 decisão sobre decisão | CONFIRMADO | guarda `.eq('status','PENDING')` em useApprovalActions.ts:31; sem RPC/transação. PR aberta #763. |
| QA-215 count exact | PARCIALMENTE | A PR #748 (mergeada 05/12 05:53 UTC) passou os totais de pedidos para count exact (useAnalyticsData.ts:51-59, :92); a evidência ("continua baixando lalamove_orders") está velha. Continua aberto: `aprovacoes: approvals.length, alertas: alerts.length` (useAnalyticsData.ts:158) e useErrorStats `total: logs.length` (useErrorLogs.ts:147). |
| FE-005 lockout no servidor | CONFIRMADO (código) | useLoginLockout.ts:77 chama clear_login_attempts e ignora o error. Divergência: as migrations 20260712210401:2 e 20260712210434:3 já revogam EXECUTE de authenticated — se a produção mostra authenticated=true, é drift fora do repo (NV). **PR aberta #770** (login-guard). |
| FE-008 errorMonitoring | CONFIRMADO | src/services/errorMonitoring.ts:72-108 ler-somar-gravar por fetch REST; user_id do cliente (:125); nenhuma migration cria upsert_runtime_error. |
| FE-159 headers Vercel | CONFIRMADO | vercel.json: nosniff, Referrer-Policy, Permissions-Policy, HSTS, immutable (:7), rewrite SPA (:2); CSP só Report-Only. |
| FE-182 teste useMFA | CONFIRMADO | src/hooks/useMFA.ts sem teste; os 5 testes citados existem. **PR aberta #774** adiciona src/hooks/__tests__/useMFA.test.ts. |
| UX-003 título do cabeçalho | CONFIRMADO | AppLayout.tsx:66 `pageConfig[pathname] ?? { title: menuTitleByPath[pathname] ?? 'Dashboard' }`, lookup exato, sem matchPath. |
| MB-036 cobertura Search Box | CONFIRMADO (doc) | docs/MAPBOX.md:98,113-114 (30/50, 60 %); scripts/geo/searchbox-coverage.ts existe. geo_settings em produção: NV. |
| MSG-012 envelope Zapp | PARCIALMENTE | `correlation?: string` (zapp.ts:49) e sem `priority`: confirmado. Mas `instance` **é** enviado quando configurado (zapp.ts:253) — a auditoria diz que não. |
| MSG-015 callback assinado | CONFIRMADO (repo) | zapp-callback/security.ts:5,17 (t=,v1=; 5 min); payload.ts:150-157 (sequence, message.status). Lado Zapp e verify_jwt em produção: NV. |
| MSG-016 message.inbound | CONFIRMADO (repo) | payload.ts:186; inbound-exec.ts existe. Banco Zapp: NV. |
| AI-2.3 order | CONFIRMADO | ORDER_NOT_PERSISTED em lalamove-api/index.ts:861 sem insert em alerts (o alerts.insert de :898 é APPROVAL_REQUIRED/WARNING; o CRITICAL é o do cancel :1065-1067); nenhum spa_id nem recotação no arquivo. |
| AI-7.1 cron lalamove_sync | CONFIRMADO (repo) | handler job-worker/index.ts:244,1219; action sync lalamove-api/index.ts:1350; nenhum cron no repo enfileira. |
| SC-33 LGPD | CONFIRMADO | não existe doc LGPD em docs/ nem RPC de exclusão do titular nas migrations; os crons de scrub citados não estão em migrations (produção: NV). |
| QA-132 (média) check-driver-alerts | CONFIRMADO | check-driver-alerts/index.ts:152 só `.eq('tracking_status','ACTIVE')`; liveOrder.test.ts não existe. |
| QA-163 (média) formatadores | CONFIRMADO | formatadores locais em NewOrderDialog.tsx:1156, MessagingSettingsPage.tsx:82, AdvancedReportsPage.tsx:54, MapsSettingsPage.tsx:97. Detalhe: 6 arquivos importam @/lib/format (não 5; falta ContractVersionUsagePanel.tsx). |
| QA-229 (média) mapa ao vivo | CONFIRMADO | LiveMapPage.tsx:186,204; useTrackingData.ts:152,168; 3 instâncias (LiveMap.tsx:107, GoogleMapsCanvas.tsx:102, Google3DCanvas.tsx:39). |
| FE-101 (média) bundle budget | CONFIRMADO | `grep bundle-budget .github/workflows` → vazio. Detalhe: performance-budget.json está na raiz, não em scripts/ci/. |
| QA-100 (média) contagens | CONFIRMADO | mapa-repo.md:40 "27 edge functions" (real 28 pastas); :43 4 specs (real 7). |
| QA-105 (média) rotate-tokens | **REFUTADO** (código) | Resolvido pela PR #738 (147677a, mergeada 05/12 02:34 UTC): rotate-tokens/index.ts:97 `isServiceRoleCaller` antes do requireAdmin; migration 20261206180000_cron_rotate_tokens.sql agenda `bitrix24_rotate_tokens_hourly`. Se a migration já foi aplicada em produção: NV. |

**Totais (44):** CONFIRMADO 37 · PARCIALMENTE 4 · REFUTADO 3. Taxa de confirmação plena 84 %; materialmente correto (confirmado + parcial) 93 %.
As 3 refutações e 2 dos 4 parciais vêm do mesmo motivo: PR mergeada entre 891b607 e 9de05fa.

## 2. PRs depois de 9de05fa e PRs abertas

- **Nenhuma PR mergeada depois de 9de05fa**: HEAD = origin/main = 9de05fa; a mais recente das 50 fechadas é a própria #773 (11:36:10 UTC).
- **Mergeadas entre 891b607 e 9de05fa que tocam itens da lista** (pelo título/etapa; as 3 primeiras reconferidas no código):
  #743→QA-092 · #741→QA-095 · #738→QA-105 · #748→QA-215 (parcial) · #762→QA-129 (Bitrix NEW) e QA-130 · #767→QA-247 · #769→QA-244 ·
  #768→QA-242 · #766→QA-246 · #765→QA-245 · #753→QA-290 · #744→QA-217 · #751→QA-230 · #742→QA-239 · #758/#736→QA-240/QA-271 ·
  #772→QA-050 (parte) · #747→QA-065 · #754→QA-208 · #764→QA-212 · #757→QA-267 · #756→QA-268 · #755→QA-269 · #760→QA-272.
  Esses ~25 itens (de várias seções) não deveriam ser usados como "abertos" sem reconferência.
- **PRs abertas → itens:**
  #775 (etapa 186) → QA-186 (parcial) · #774 (etapa 096) → QA-096 (iniciado_abandonado) e FE-182 (adiciona useMFA.test.ts) ·
  #770 (lockout por IP, edge login-guard) → FE-005 · #763 (etapa 122) → QA-122 e QA-094 · #746 (etapa 216) → QA-216 ·
  #745 (etapa 027) → QA-027 · #737 (etapa 111) → QA-111 · #729 (274-276) → QA-274/275/276 · #723 (etapa 182) → QA-182.

## 3. CI da main

- Workflow CI/CD (id 280851944), branch main: das últimas 60 execuções, **40 failure, 16 cancelled, 4 success**. Último sucesso: run #1908 (d812d99, 04/12 21:05 UTC). Desde então **nenhum** verde (primeira falha: #1915, 8c79059).
- Job que falha em **40/40** runs falhos: `Deno Edge Function I/O Integration Tests` (passo "Run Edge Function I/O integration tests"); 1 run teve também `Guarda AGENTS.md / docs/agentes`.
- Causa no run mais recente (#2073, 9de05fa, job 145660439517): `37 passed | 2 failed` —
  `external-db-bridge/index.test.ts:218` (rejects unauthenticated: status ok, mas o corpo não contém "Unauthorized"/"error", assert em :226) e
  `:229` (CORS preflight: header access-control-allow-origin = null, :233). Os testes batem na edge **implantada** em produção.
  Hipótese (NÃO VERIFICADA): external-db-bridge não tem bloco no config.toml → verify_jwt=true → o gateway do Supabase responde antes do código (index.ts:218-227), com outro corpo e sem CORS.
- Esse job só roda em push na main (ci.yml:294 `if: github.ref == 'refs/heads/main'`), então não bloqueia PR; mas a main está vermelha há ~14 h e o AGENTS.md:87-88 diz o contrário.
- Branch protection: `gh api .../branches/main/protection/required_status_checks` → 403 (token sem permissão); não confirmei a lista de required checks.
