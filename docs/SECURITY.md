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

### Desenvolvimento
- [ ] `.env` no `.gitignore`
- [ ] Secrets no Supabase
- [ ] RLS habilitado
- [ ] Sem senhas hardcoded

### ProduÃ§Ã£o
- [ ] HTTPS ativo
- [ ] Rate limiting configurado
- [ ] Logs sem dados sensÃ­veis
- [ ] Backups automÃ¡ticos
- [ ] 2FA habilitado

## Vulnerabilidades

**NÃƒO criar issue pÃºblica**

Email: security@promobrindes.com

---

**Mantido por:** Security Team
