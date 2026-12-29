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
cujo diretório não existe derruba o deploy inteiro; se a publicação falhar, o workflow republica as
edges afetadas do último SHA verde (no health check, só as que pararam de responder); e `apply-migrations.yml` roda **cada arquivo em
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

Cada peça tem um caminho próprio — não existe "rollback do sistema" num botão só. A ordem abaixo é a
de menor risco: front primeiro (mais rápido e reversível), banco por último (só para frente).

### Front (Vercel) — promover o deploy anterior

Não precisa de commit. O Vercel guarda os deploys anteriores e o alias de produção pode apontar de volta:

```bash
# lista os deploys do projeto e pega a URL do anterior que estava bom
npx vercel ls lalamove-v2-pro
# devolve o alias de produção para aquele deploy
npx vercel rollback <url-do-deploy-anterior>
```

No painel: projeto `lalamove-v2-pro` > *Deployments* > no deploy anterior, menu `⋯` > **Promote to
Production** (ou **Instant Rollback**). O alias `lalamove-v2.vercel.app` passa a servir o build antigo em
poucos segundos, sem rebuild.

### Edge functions — reverter o commit e deixar o workflow republicar

`deploy-edges.yml` publica **todas** as funções a partir do commit que disparou o `push` em `main`.
Se a publicação falhar, ele já republica as edges afetadas a partir do último SHA verde; se o health
check falhar, só as que respondiam antes e pararam. O run fica vermelho e a `main` continua com o
código novo. Então o rollback correto (inclusive para
defeito que o health check não pega) é reverter o commit que quebrou a função:

```bash
git revert <sha-do-commit-da-edge>
git push origin main          # deploy-edges.yml republica todas as edges a partir do novo HEAD
```

Verificação (o que prova que voltou): `supabase functions list --project-ref iecgydonctmabiijadsf` mostra
a `version` nova e a função responde no formato antigo.

Republicar **um SHA antigo sem reverter a `main`** exige token do Supabase na máquina
(`supabase functions deploy <nome> --project-ref iecgydonctmabiijadsf` a partir de um worktree no SHA
anterior) — no repo isso só é automático quando o próprio deploy falha. Prefira o revert: o `main` continua sendo a fonte
de verdade e ninguém esquece a função publicada à mão.

### Migrations — só para frente

Não há rollback de migration: uma migration aplicada fica no ledger
(`supabase_migrations.schema_migrations`) e o `apply-migrations.yml` roda cada arquivo em transação
própria. Para desfazer um efeito, escreva **outra** migration que reverte o DDL (drop da coluna/tabela,
`CREATE OR REPLACE` da function anterior) e aplique pelo mesmo caminho (`workflow_dispatch` com `files`).
Antes de qualquer DDL destrutivo, faça backup (`make backup`).

### Via Git (o que o revert NÃO faz)

`git revert` restaura o código; ele **não** desfaz migration aplicada nem deploy já promovido. Depois do
revert, confirme: (a) o run de `deploy-edges.yml` ficou verde, (b) o Vercel promoveu o build novo,
(c) o ledger não ganhou migration inesperada.

## Checklist Pós-Deploy

- [ ] Logs sem erros (1h)
- [ ] Webhooks funcionando
- [ ] Realtime conectado
- [ ] Edge Functions OK
- [ ] Métricas normais

---

**Mantido por:** DevOps Team
