# 🔒 Security - Lalamove Guardian

## Variáveis Sensíveis

### ❌ NUNCA commitar:
```
.env
.env.local
*.pem
*.key
```

### ✅ Usar Supabase Secrets:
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

### Políticas Obrigatórias:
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

Materialized view **não** aceita `security_invoker`: o controle é `REVOKE`/`GRANT` (ver `docs/SECURITY.md`
da PR de motoristas) mais consumo via RPC.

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

## Autenticação

### HMAC (Lalamove):
```typescript
const signature = crypto
  .createHmac('sha256', secret)
  .update(body)
  .digest('hex');
```

### OAuth2 (Bitrix24):
- Tokens em Supabase Secrets
- Refresh automático

## Checklist

### Desenvolvimento
- [ ] `.env` no `.gitignore`
- [ ] Secrets no Supabase
- [ ] RLS habilitado
- [ ] Sem senhas hardcoded

### Produção
- [ ] HTTPS ativo
- [ ] Rate limiting configurado
- [ ] Logs sem dados sensíveis
- [ ] Backups automáticos
- [ ] 2FA habilitado

## Vulnerabilidades

**NÃO criar issue pública**

Email: security@promobrindes.com

---

**Mantido por:** Security Team
