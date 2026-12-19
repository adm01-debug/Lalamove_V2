# Security Checklist - Lalamove Guardian

Estado medido em **2026-12-17**. Cada linha traz a prova: arquivo, workflow do CI ou
consulta feita no banco de produção. Item marcado significa "existe e está ativo
hoje", não "alguém disse que fez". Item não marcado traz o que falta.

## Desenvolvimento

### Código
- [x] Nenhuma senha hardcoded — `scripts/ci/check-repo-secrets.mjs` varre todo arquivo versionado atrás dos formatos de credencial do projeto e roda no CI (`ci.yml:412`). Nasceu depois que a chave e o segredo HMAC da Lalamove vazaram em texto puro num export do n8n.
- [x] `.env` no `.gitignore` — `.gitignore:16-18` (`.env`, `.env.*`, com `!.env.example`). `git ls-files` não devolve nenhum `.env`.
- [x] Secrets no Supabase — 18 secrets no GitHub Actions (credenciais do Supabase, banco e usuários de E2E) e `check-pr-workflow-secrets.mjs` impede que workflow de PR receba segredo privilegiado (`ci.yml:205`).
- [x] TypeScript strict mode — `strict: true` em `tsconfig.json:10`, `tsconfig.app.json:25`, `tsconfig.node.json:16` e `tsconfig.e2e.json:12`. `typecheck-ratchet.mjs` impede erro novo.
- [ ] ESLint security rules — o projeto usa `eslint-plugin-jsx-a11y`, `react-hooks` e `react-refresh`; **não** há `eslint-plugin-security`. O que existe no lugar é `lint-ratchet.mjs` (dívida de lint não cresce) e `implicit-any-ratchet.mjs`. Regra de segurança de lint é decisão de escopo, não dívida silenciosa.

### Dependências
- [x] `npm audit` sem HIGH/CRITICAL — medido em 2026-12-17: 0 de tudo (`info 0, low 0, moderate 0, high 0, critical 0`) em dependências de produção.
- [x] Dependabot habilitado — `.github/dependabot.yml` versionado.
- [x] Lockfile commitado — `package-lock.json` versionado; `check-deps-sem-uso.mjs` barra dependência de runtime sem uso (`ci.yml:312`).

### Git
- [x] Pre-commit hook ativo — medido em 2026-12-19: `.githooks/` versionado (`pre-commit` roda `scripts/ci/check-repo-secrets.mjs` e `scripts/pre-commit-secrets.sh`; `commit-msg` valida a mensagem), ativado por `npm install` via `prepare` (`package.json:25` → `scripts/ci/install-git-hooks.mjs` → `core.hooksPath=.githooks`). Bit executável garantido na PR #1555.
- [x] Branch protection em `main` — **medido pela API do GitHub em 2026-12-17**: proteção ativa com 10 checks obrigatórios (`lint-and-typecheck`, `test`, `build`, `security`, `Deno Contract Tests`, `E2E (Playwright)`, `Guarda AGENTS.md / docs/agentes` e os três de Geo/SQL), force-push bloqueado, deleção de branch bloqueada, `enforce_admins: true`. *(O cabeçalho de `scripts/ci/github-settings-guard.mjs:10` ainda diz que `main` não tem proteção — medição de 08/11; o código está errado, a proteção existe.)*
- [x] Require PR reviews — `required_pull_request_reviews` está configurado com `required_approving_review_count: 0`. Traduzindo: PR passa pela proteção, mas **não exige aprovação humana** — combina com o modelo de trabalho deste repo (um agente por branch, gate é o CI). Ver "Decisões pendentes".

## Banco de Dados

### RLS
- [x] RLS habilitado em todas tabelas — consultado em produção em 2026-12-17: **95 tabelas em `public`, 0 sem RLS**, 235 políticas.
- [x] Políticas testadas — `supabase/tests/04_rls_negativa.sql` (tenta o acesso que deve ser negado) e `05_policies_rls.sql`, rodando no CI.
- [x] Nenhum `USING (true)` em prod — 17 políticas usam `USING (true)` e todas foram conferidas uma a uma em 2026-12-17: 8 são de `service_role` (`job_queue`, `lalamove_uapi_snapshot`, `message_templates`, `messaging_settings`, `messaging_usage`, `notification_messages`, `notification_optouts`, `notification_routes` — role que já ignora RLS por definição) e 9 são `SELECT` para `authenticated` em tabela de referência sem dado de cliente (`ext_cargos`, `ext_colaboradores`, `ext_contatos`, `ext_departamentos`, `ext_empresas`, `ext_fornecedores`, `ext_transportadoras`, `feature_flags`, `region_cache`). Nenhuma libera escrita em dado de cliente.

### Backups
- [x] Backup automático diário — `.github/workflows/backup-diario.yml`, `cron: '17 5 * * *'`; último run em 2026-12-17: **success**.
- [x] Teste de restore mensal — `.github/workflows/restore-drill.yml`, `cron: '47 5 1 * *'`.
- [x] Backups seguros — workflows usam `secrets.SUPABASE_DB_URL` e o job roda com permissão mínima; `check-pr-workflow-secrets.mjs` impede que o segredo chegue em workflow acionado por PR.

## API e Integrações

### Autenticação
- [x] HMAC implementado (Lalamove) — `lalamove-webhook/index.ts:275-286` valida `x-lalamove-signature` sobre o corpo cru (por isso o proxy repassa os bytes originais, `_shared/contract.ts:295`); comparação em tempo constante em `lalamove-webhook/security.ts:8`; falha vira `rejection` auditada.
- [x] OAuth2 seguro (Bitrix24) — `_shared/bitrix24-oauth-state.ts:11-39` assina o `state` com HMAC-SHA256; callbacks em `bitrix24-oauth-callback`.
- [x] API keys rotacionadas — as credenciais da Lalamove foram trocadas depois do vazamento no n8n (é o incidente 28/11 registrado no topo de `check-repo-secrets.mjs`). Rotação periódica semestral segue como tarefa aberta (ver "Decisões pendentes").

### Rate Limiting
- [x] Webhooks limitados (100/min) — `lalamove-webhook/replay.ts:12-14`: 100 requisições por janela de 60 s, bloqueio de 5 min ao estourar, mais allowlist de IP da Lalamove (`TRUSTED_IP_PATTERNS`) e janela anti-replay. Devolve `X-RateLimit-Limit` no header (`index.ts:240`).
- [x] API limitada — `readLalamoveRateLimits` (`_shared/lalamove-rate-limits.ts:44`) lê o consumo informado pela própria Lalamove e grava em `lalamove_rate_limits`, com trigger que abre alerta crítico a partir de 95% da cota.
- [x] Retry com backoff — `lalamove-api/index.ts` e `job-worker/index.ts`.

### HTTPS
- [x] HTTPS only — redirect de HTTP para HTTPS declarado em `vercel.json`.
- [x] HSTS header — `vercel.json:19`: `max-age=63072000; includeSubDomains; preload`.
- [x] Certificados válidos — TLS terminado pela Vercel (certificado renovado pela plataforma, não é item de código).

## Produção

### Infraestrutura
- [x] Firewall configurado — a edge do webhook só aceita IP da lista da Lalamove (`replay.ts:16-19`); o resto das edges exige JWT ou `service_role`.
- [x] IP whitelist — `TRUSTED_IP_PATTERNS` em `lalamove-webhook/replay.ts` (faixas AWS da Lalamove + loopback).
- [x] Logs ativos — `webhook_events`, `system_logs`, `auth_logs`, `alerts`; retenção automatizada em `webhook_events_retencao` e `limpezas_automaticas_fora_da_agenda` (migrations).

### Monitoramento
- [x] Alertas configurados — **infraestrutura completa**: 22 configurações em `alert_configurations` (21 habilitadas), escalonamento ligado nas 22, worker de escalonamento `escalate-unacknowledged-alerts` rodando a cada 5 min (último run: success). Ver "Decisões pendentes" para o que falta para o alerta chegar de fato.
- [x] Logs monitorados — `lalamove-stale-order-monitor` e `lalamove-sync-active` rodando a cada 10 min, mais o watchdog de hora em hora (`lalamove-token-refresh`) que abre alerta quando o snapshot vence, quando a sessão expira, quando o webhook para e quando o saldo cai.
- [x] Uptime monitoring — 24 cron jobs ativos em produção, todos com `cron.job_run_details` em `success`; `invoke_edge` aciona as edges periodicamente e o resultado fica no ledger.

### Compliance
- [x] LGPD compliance — `docs/LGPD_MENSAGERIA.md` (base legal, opt-out e minimização para mensageria); `notification_optouts` registra a recusa.
- [x] Dados criptografados — TLS em trânsito ponta a ponta; em repouso pelo Supabase (AES-256). Segredos de integração só em variável de ambiente das edges, nunca em tabela.
- [x] Política de retenção — migrations `20261220090000_webhook_events_retencao.sql`, `20261219093100_cron_web_vitals_retencao.sql` e `20270105092000_limpezas_automaticas_fora_da_agenda.sql`, além do job `notification_messages_scrub_bodies` (04:25 diário, limpa o corpo das mensagens antigas).

## Pós-Incidente

- [x] Procedimento documentado — `docs/RUNBOOK_LALAMOVE.md` (7 cenários com sinal, diagnóstico e correção), `docs/RUNBOOK_GOOGLE_MAPS.md`, `docs/RUNBOOK_MAPBOX.md`.
- [x] Contatos atualizados — o runbook §7 define os três níveis com prazo: 0–15 min operações (alerta multi-canal), 15–60 min engenharia de integração, acima de 60 min ou perda financeira suporte corporativo da Lalamove com os `x-request-id` afetados.
- [x] Plano de comunicação — canal por tipo de alerta definido em `alert_configurations` (WhatsApp, e-mail, Slack, SMS, tarefa no Bitrix24, grupo Zapp, webhook n8n), com escalonamento e canal de fallback.

---

## Decisões pendentes

Itens que a medição de 2026-12-17 mostrou completos na infraestrutura e vazios na
ponta. Não são código: são cadastro.

1. **Destinatário dos alertas.** Das 22 configurações, 21 estão habilitadas e apenas
   **2 têm algum destino**; **nenhuma** tem destino de escalonamento preenchido
   (`escalation_email_addresses`, `escalation_whatsapp_numbers`,
   `escalation_slack_channels`, `fallback_recipients` todos vazios).
2. **`INTEGRATION_FAILURE` desabilitada.** É o tipo com mais disparo em produção
   (38 WARNING e 3 CRITICAL em 24 h) e é justamente ele que está com
   `is_enabled = false` — as falhas de integração entram em `alerts` e não saem
   por `send-notification`.
3. **Revisão humana em PR.** `required_approving_review_count` é 0. Se a intenção
   for exigir revisão, é mudança de configuração do GitHub, não de código.
4. **Rotação periódica de credencial.** Não existe rotina agendada de rotação para
   `LALOVE_API_KEY`/`LALOVE_API_SECRET`, Distance Matrix nem para a senha do
   portal UAPI. A troca do incidente de 28/11 foi manual.

---

**Mantido por:** Security Team · última medição: 2026-12-17
