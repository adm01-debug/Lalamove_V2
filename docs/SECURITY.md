# ðŸ”’ Security - Lalamove Guardian

## VariÃ¡veis SensÃ­veis

### âŒ NUNCA commitar:
```
.env
.env.local
*.pem
*.key
```

### âœ… Usar Supabase Secrets:
```bash
supabase secrets set LALAMOVE_API_KEY=xxx
supabase secrets set LALAMOVE_API_SECRET=yyy
```

## Row Level Security (RLS)

### Verificar RLS:
```sql
SELECT tablename, rowsecurity 
FROM pg_tables 
WHERE schemaname = 'public';
```

### PolÃ­ticas ObrigatÃ³rias:
```sql
CREATE POLICY "drivers_select" ON drivers
FOR SELECT USING (auth.uid() IS NOT NULL);
```

### Views e materialized views:
View comum roda com o privilégio do **owner** (`postgres`), o que anula a RLS das tabelas que ela lê.
Toda view nova que atravessa uma tabela com RLS precisa nascer com `security_invoker`:

```sql
CREATE VIEW public.minha_view WITH (security_invoker = true) AS ...;
-- view que já existe:
ALTER VIEW public.minha_view SET (security_invoker = true);
```

Caso servido: `public.cache_status` (migration `20261228120000`) lia `cache_refresh_log`, cuja policy é
"somente `has_role(auth.uid(), 'admin')`" — e entregava `last_refresh`/`row_count` a qualquer autenticado.
Depois do `security_invoker`, quem não é admin recebe o join nulo; por isso a UI trata
`last_refresh IS NULL` como **frescor desconhecido**, não como cache vencido.

### Materialized views
Materialized view **não aceita** `CREATE POLICY` — `ALTER MATERIALIZED VIEW ... ENABLE ROW LEVEL SECURITY`
falha. A única defesa é o `GRANT`: se a view carrega dado pessoal, `authenticated` não recebe `SELECT`,
e o front lê por uma RPC `SECURITY DEFINER` que checa papel com `has_role`.
Aplicado em `driver_stats_cache` (`driver_name`, `phone`) — ver
`20261228092000_rpc_driver_stats_manager.sql` (cria a RPC `driver_stats_manager`) e
`20261228092100_driver_stats_cache_encerra_grant.sql` (revoga o `SELECT` de
`authenticated` depois que o front já lê pela RPC — em duas etapas para não derrubar
`/cache-monitoring` no intervalo entre aplicar o banco e o deploy).

## Funções `SECURITY DEFINER`

Toda função criada com `SECURITY DEFINER` nasce executável pelo cliente `anon` na
API REST: o `default privilegios` do Supabase (owner `postgres`, schema `public`)
concede `EXECUTE` a `anon`, `authenticated` e `service_role` em toda função nova, e
`REVOKE ALL ... FROM PUBLIC` **não** remove esse grant direto.

Regra para migration:

```sql
REVOKE ALL ON FUNCTION public.minha_funcao(text) FROM PUBLIC, anon, authenticated;
GRANT  EXECUTE ON FUNCTION public.minha_funcao(text) TO service_role;  -- ou authenticated
```

`anon` só em função que roda antes de existir sessão (login). `SECURITY DEFINER`
que escreve ou apaga dado de terceiro fica com `service_role` apenas.

A guarda é automática: `scripts/ci/check-migrations-least-privilege.mjs` (job
`security`) reprova migration nova com `SECURITY DEFINER` sem revoke de `anon` e de
`PUBLIC`. A dívida das migrations antigas está congelada em
`scripts/ci/migrations-least-privilege-baseline.json`.

Medido em 13/12/2026: 10 funções fora da regra — a mais grave,
`lgpd_esquecer_telefone(text)`, apagava telefone de motorista por qualquer um com a
chave do bundle. Corrigidas em `20261228090000_revoke_execute_funcoes_internas_redefinidas.sql`.
## Rate Limiting

### Webhook:
- 100 requests/min
- Bloqueio 5min se exceder

### API:
```typescript
const { data } = useQuery({
  queryKey: ['drivers'],
  retry: 3,
  retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 30000)
});
```

## AutenticaÃ§Ã£o

### HMAC (Lalamove):
```typescript
const signature = crypto
  .createHmac('sha256', secret)
  .update(body)
  .digest('hex');
```

### OAuth2 (Bitrix24):
- Tokens em Supabase Secrets
- Refresh automÃ¡tico

## Checklist

Este checklist é o **único** do repositório (não existe `SECURITY_CHECKLIST.md`). `[x]` só com a prova
listada — ao mexer, mantenha a prova junto do item; `[ ]` é dívida aberta.

### Desenvolvimento
- [x] `.env` no `.gitignore` — `.gitignore:15-18` bloqueia `.env` e `.env.*`, libera `.env.example`; nenhum `.env` versionado.
- [ ] Secrets no Supabase — só o próprio painel prova o conjunto atual (fora do alcance do repo).
- [x] RLS habilitado — migrations + guardas `scripts/ci/check-migrations-least-privilege.mjs` e testes SQL de RLS.
- [x] Sem senhas hardcoded — `scripts/ci/check-repo-secrets.mjs` (`ci.yml:414`) e `check-bundle-secrets.mjs` (`:199`) reprovam chave no repo e no bundle.

### Produção
- [x] HTTPS ativo — `vercel.json:19` manda `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`.
- [ ] Rate limiting configurado — `lalamove_rate_limits` cobre a **cota da API Lalamove**; o webhook não tem
      contador de requisições por IP (a aba Rate Limiting do painel não registra chamada de edge).
- [x] Logs sem dados sensíveis — `telemetry-csp-report` + mascaramento por view (`orders_safe_view`, `drivers_safe_view`).
- [x] Backups automáticos — `backup-diario.yml` (diário, 05:17 UTC) e `restore-drill.yml` (mensal) provam dump e volta.
- [x] 2FA habilitado — `useMFA` + `ProtectedRoute` exigem `aal2` (17 no inventário de rotas); teste `src/components/auth/ProtectedRoute.mfaDefault.test.tsx`.

### Mensageria (Zapp / SMS)
- [x] Callback Zapp autenticado por HMAC — `supabase/config.toml:146-147` (`verify_jwt=false` em `zapp-callback`) e `zapp-callback/security.ts` (assinatura `t=,v1=`, janela anti-replay `REPLAY_WINDOW_SECONDS`, segredo de leitura separado do de escrita); coberto por `zapp-callback/security.test.ts`.
- [x] Envio Lalamove -> Zapp autenticado — `_shared/channels/zapp.ts:612-626` usa a porta `external-send-message` com `x-cron-secret` (`ZAPP_EXTERNAL_SEND_SECRET`) quando configurada, ou `ZAPP_API_KEY` no canal direto; teste `_shared/channels/zapp.test.ts:411-551`.
- [x] Rotacao de segredo sem queda — `ZAPP_CALLBACK_SECRET_PREVIOUS` aceita o segredo anterior durante a troca (`zapp-callback/security.test.ts:140-221`, seis testes); procedimento em `docs/agentes/mensageria.md` secao "Rotação de chave".
- [x] MFA na configuracao de mensageria — rota `/settings/messaging` exige `requiredRole="admin"` + `requireMFA` (`src/App.tsx:223`).
- [x] Nenhuma chave de mensageria no bundle — `ZAPP_API_KEY`, `ZAPP_CALLBACK_SECRET`, `ZAPP_EXTERNAL_SEND_SECRET` e `SMS_PROVIDER_API_KEY` sao lidos so em edge functions (`Deno.env`); `scripts/ci/check-bundle-secrets.mjs` reprova segredo no bundle (`ci.yml:199`).
- [ ] Troca de segredo em producao — so o painel de secrets prova a troca real (fora do alcance do repo).

## Vulnerabilidades

**NÃƒO criar issue pÃºblica**

Email: security@promobrindes.com

---

**Mantido por:** Security Team
