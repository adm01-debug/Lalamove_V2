# Pipeline de deploy das edge functions — 2026-11

## Como funciona

`.github/workflows/deploy-edges.yml` roda em todo push no `main` que toque
`supabase/functions/**` ou `supabase/config.toml` (e manualmente via
*Run workflow*). Ele instala o Supabase CLI e executa:

```bash
supabase functions deploy --yes --project-ref iecgydonctmabiijadsf
```

O `--yes` é obrigatório em CI: o CLI 3.x pede confirmação para deploy em
produção e, sem terminal, o run anterior falhou sem publicar nada.

Isso implanta **todas** as functions e aplica o `verify_jwt` por function
declarado no `supabase/config.toml` — o `main` passa a ser a fonte de verdade
do que está no ar.

Depois de publicar, o workflow faz dois testes: `provider-status` no
`geo-gateway` (prova que o gateway responde e tem provedor configurado) e um
health check OPTIONS em **cada** edge tocada no push (HTTP 200/204/401/403
conta como no ar; 404 ou timeout derruba o run).

## Pré-requisito (uma vez)

Secrets de Actions no repo usados pelo workflow — **todos os três** precisam
existir; faltando qualquer um, o passo correspondente falha:

| Secret | Para quê |
|---|---|
| `SUPABASE_ACCESS_TOKEN` | Personal Access Token do Supabase; autentica `supabase functions deploy` e `functions list` |
| `VITE_SUPABASE_URL` | base dos health checks e do smoke test (`$SUPABASE_URL/functions/v1/<edge>`) |
| `SUPABASE_SECRET_KEY` | chave enviada no health check das edges alteradas e no `provider-status` do `geo-gateway` |

O token nunca entra em código ou log. No workflow, `VITE_SUPABASE_URL` é
exposto como `SUPABASE_URL` e `SUPABASE_SECRET_KEY` como `GATEWAY_KEY` — são
nomes internos do job, não secrets separados.

## Mapa de verify_jwt (resumo)

| Function | verify_jwt | Por quê |
|---|---|---|
| lalamove-webhook, llm-wh | **false** | Lalamove não envia JWT; assinatura HMAC validada em código |
| mcp-query | **false** | valida JWT em código + RPC de autorização |
| login-guard, password-reset-request, eventos-inbox | **false** | chamados antes de existir sessão, ou por sistema externo com segredo próprio (login, redefinição de senha, entrada de evento assinada) |
| telemetry-csp-report, web-vitals | **false** | o navegador não envia JWT em `report-uri`/beacon |
| sms-callback, zapp-callback, new-device-alert | **false** | webhooks de terceiros; autenticados por assinatura/segredo próprio em código |
| eventos-despachante | **false** | chamada pelo `pg_cron`, sem JWT; autentica pelo `x-cron-secret` conferido em código |
| check-driver-alerts, escalate-alerts, evaluate-driver | **false** | chamadas de servidor para servidor (simulate-driver-movement, job-worker, cron e webhook) com Bearer interno, sem sessão de usuário |
| todas as demais (21) | true | callers são frontend autenticado ou Bearer service_role |

São **36** functions em `supabase/functions/` (fora `_shared`): 15 com
`verify_jwt = false` e 21 com `verify_jwt = true`. Fonte da verdade é o
`supabase/config.toml`; a tabela completa, gerada do arquivo, fica em
`docs/ci/MATRIZ_EDGE_TABELA.md`.

⚠️ Jobs de `pg_cron` que invocam functions com `verify_jwt = true` precisam
enviar `Authorization: Bearer <service_role>` — com anon key o cron recebe 401.

## Segredos a rotacionar (ação do dono)

Estas credenciais circularam fora do cofre durante a configuração e devem ser
rotacionadas no dashboard do Supabase (Settings → API / Access Tokens):

1. `sb_secret_...` (secret key do projeto) — revogar e gerar nova; atualizar
   onde for consumida (n8n, scripts).
2. Personal Access Token `sbp_...` — revogar e gerar novo; o novo vira o
   `SUPABASE_ACCESS_TOKEN` do Actions.
3. Credenciais Lalamove (API key/secret e sessão UAPI) — rotacionar no portal
   da Lalamove e atualizar os secrets das edge functions
   (`supabase secrets set`).

Após rotacionar, rodar o workflow manualmente para confirmar que o deploy
continua verde.
