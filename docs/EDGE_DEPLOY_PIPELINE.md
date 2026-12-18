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

Secrets de Actions no repo usados pelo workflow — **todos os quatro** precisam
existir; faltando qualquer um, o passo correspondente falha:

| Secret | Para quê |
|---|---|
| `SUPABASE_ACCESS_TOKEN` | Personal Access Token do Supabase; autentica `supabase functions deploy` |
| `SUPABASE_URL` | base dos health checks (`$SUPABASE_URL/functions/v1/<edge>`) |
| `SUPABASE_SECRET_KEY` | chave enviada nos health checks (edge com `verify_jwt` barra sem ela) |
| `GATEWAY_KEY` | chave usada no smoke test `provider-status` do `geo-gateway` |

O token nunca entra em código ou log.

## Mapa de verify_jwt (resumo)

| Function | verify_jwt | Por quê |
|---|---|---|
| lalamove-webhook, llm-wh | **false** | Lalamove não envia JWT; assinatura HMAC validada em código |
| mcp-query | **false** | valida JWT em código + RPC de autorização |
| todas as demais | true | callers são frontend autenticado ou Bearer service_role |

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
