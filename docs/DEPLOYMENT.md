# 🚀 Deployment - Lalamove Guardian

**Versão:** 2.0.0 (2026-11-29 — o fluxo anterior, "auto-deploy via Lovable", **não vale mais**)

> **Correção de 2026-11-29 (etapa 064):** esta seção descrevia a produção como
> `https://lalamove-guardian.lovable.app` com auto-deploy da Lovable aplicando front, edges **e
> migrations**. Nada disso corresponde ao repo hoje. O texto antigo induziu a declarar migration
> "em produção" só porque foi mergeada. O fluxo real é o abaixo.

## Ambientes

### Development
- **URL:** http://localhost:54321
- **Comando:** `supabase start`

### Production
- **Frontend:** Vercel (build a partir do GitHub — ver `.github/workflows/ci.yml` job `deploy` e o
  check `Vercel` em cada PR). **Branch:** `main`.
- **Banco e Edge Functions:** Supabase projeto `iecgydonctmabiijadsf`
  (`https://iecgydonctmabiijadsf.supabase.co`).
- **Nada sobe "sozinho" por push.** Cada peça tem um gatilho próprio — ver a tabela abaixo.

## Deploy Process — o que cada merge dispara

| Peça | Gatilho real | Workflow |
| --- | --- | --- |
| Frontend (SPA) | push em `main` | Vercel (integração GitHub) |
| Edge functions | push em `main` **filtrado** por `supabase/functions/**` e `supabase/config.toml`, ou `workflow_dispatch` | `.github/workflows/deploy-edges.yml` |
| Migrations | **disparo manual** (`workflow_dispatch`, inputs `files` e `dry_run`) | `.github/workflows/apply-migrations.yml` |

Detalhes que mudam a decisão: `deploy-edges.yml` publica **todas** as funções de uma vez
(`functions deploy --yes` sem nome) com CLI pinado em 3.2.0 — declarar no `config.toml` uma função
cujo diretório não existe derruba o deploy inteiro; e `apply-migrations.yml` roda **cada arquivo em
requisição própria** (transação própria) e registra no ledger. Ver `docs/agentes/deploy.md` e
`docs/agentes/banco.md`.

### 1. Commit e Push
```bash
git add .
git commit -m "feat: nova funcionalidade"
git push origin main
```

### 2. Verificação (o que realmente prova deploy)

```bash
# edge implantada = responde com o formato novo
curl -s -o /dev/null -w '%{http_code}\n' \
  -X POST https://iecgydonctmabiijadsf.supabase.co/functions/v1/lalamove-api \
  -H "apikey: $VITE_SUPABASE_PUBLISHABLE_KEY" -H 'Content-Type: application/json' -d '{}'

# migration aplicada = ledger
# SELECT version FROM supabase_migrations.schema_migrations ORDER BY version DESC LIMIT 5;
```

O `curl .../health` que existia aqui apontava para um endpoint que **não existe** — removido.

## Migrations

### Criar Migration
```bash
supabase migration new add_new_table
nano supabase/migrations/xxx_add_new_table.sql
supabase db reset  # Aplicar local
git push           # PR -> merge (o merge NÃO aplica nada)
```

Depois do merge, o apply é o disparo manual de `.github/workflows/apply-migrations.yml` com a lista de
arquivos em ordem. Só então a migration está em produção.

### Verificar em Produção
```sql
SELECT * FROM supabase_migrations.schema_migrations
ORDER BY version DESC LIMIT 5;
```

## Secrets

### Configurar
```bash
supabase secrets set LALAMOVE_API_KEY=xxx
supabase secrets set LALAMOVE_API_SECRET=yyy
```

### Listar
```bash
supabase secrets list
```

## Rollback

### Via Git
```bash
git revert HEAD
git push origin main
```

### Via Lovable UI
1. Acessar "Deployments"
2. Selecionar versão anterior
3. "Redeploy"

## Checklist Pós-Deploy

- [ ] Logs sem erros (1h)
- [ ] Webhooks funcionando
- [ ] Realtime conectado
- [ ] Edge Functions OK
- [ ] Métricas normais

---

**Mantido por:** DevOps Team
