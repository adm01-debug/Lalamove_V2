# Backup e restore do banco

Fecha SC-15, SC-D8 e SC-16 da auditoria `docs/auditorias/PENDENCIAS_DOCS_X_REALIDADE_2026-12-05.md`.

Antes disto existia `scripts/backup.sh` e **nada o executava**: nem cron, nem workflow, nem doc. O
banco dependia só do backup nativo do Supabase, cuja retenção depende do plano — e ninguém sabia qual era
o plano.

## O que existe agora

| Peça | O que faz | Quando roda |
| --- | --- | --- |
| `.github/workflows/backup-diario.yml` | `pg_dump` de `public`, comprime, verifica, criptografa (AES-256) e publica como artefato `backup-banco` (retenção 35 dias) | todo dia, 05:17 UTC (02:17 BRT) |
| `scripts/backup.sh` | o dump em si + as verificações (tamanho mínimo, `gzip -t`, presença das tabelas centrais) | chamado pelo workflow |
| `.github/workflows/restore-drill.yml` | baixa o último `backup-banco`, restaura num Postgres descartável e compara linha a linha com o dump | dia 1 de cada mês, 05:47 UTC |
| `scripts/restore-drill.sh` | o restore e a conferência | chamado pelo workflow |
| `scripts/restore-drill-stub.sql` | `auth.users` + `auth.uid()/jwt()/role()` mínimos, sem os quais o dump de `public` não carrega | usado pelo drill |

**Nada disso substitui o backup nativo do Supabase.** O nativo cobre `auth`, `storage` e o PITR (se o
plano tiver); o nosso cobre os **dados e o schema de `public`**, fica fora da conta Supabase (artefato do
GitHub) e prova, todo mês, que volta.

## Secret necessário

`SUPABASE_DB_URL` — a mesma URL que o coletor de snapshot usa (`postgres://...` do pooler em modo
session). Sem ele:

- o backup diário sai **verde com aviso** (`::warning::Secret SUPABASE_DB_URL nao definido`);
- no `workflow_dispatch` manual ele **falha**, para a pessoa ver;
- o drill mensal sai verde com aviso "sem artefato".

Essa é a mesma convenção do job `banco` de `contexto.yml`: falta de secret não pinta 30 runs vermelhos por
mês, mas também não finge que existe backup.

`BACKUP_ENCRYPTION_KEY` — a senha dos arquivos publicados. Sem ela o backup diário **falha** e nada é
publicado. Guardar uma cópia fora do GitHub: sem a senha, nenhum backup criptografado abre.

## Como conferir que o backup está rodando

```sh
gh run list --workflow=backup-diario.yml --limit 5
gh api repos/adm01-debug/Lalamove_V2/actions/artifacts?name=backup-banco \
  --jq '.artifacts[] | "\(.created_at) \(.size_in_bytes) bytes (expira \(.expires_at))"'
```

O resumo de cada run mostra o nome do arquivo e o tamanho (`$GITHUB_STEP_SUMMARY`).

## Restaurar de verdade (procedimento manual)

Só o dono faz, e só quando precisar. O dump **não** contém `auth` e `storage` — usuários, senhas e
arquivos voltam pelo backup nativo do Supabase.

1. Baixar o artefato do run desejado (Actions → Backup diario do banco → Artifacts → `backup-banco`).
2. Abrir e descomprimir (com a senha em `BACKUP_ENCRYPTION_KEY`):
   `openssl enc -d -aes-256-cbc -pbkdf2 -iter 600000 -in backup_AAAAMMDD_HHMMSS.sql.gz.enc -out backup.sql.gz -pass env:BACKUP_ENCRYPTION_KEY`
   e depois `gunzip backup.sql.gz`.
3. Escolher o destino:
   - **projeto Supabase novo** (recomendado para ensaio): criar projeto, pegar a URL direta do banco e
     rodar `psql "$URL" -v ON_ERROR_STOP=1 -f backup_....sql`;
   - **produção** (só em incidente): `psql "$URL" -v ON_ERROR_STOP=1 -f backup_....sql` com a URL direta
     (não a do pooler em modo transaction, que não aceita script longo).
4. Conferir: `select count(*) from public.lalamove_orders;` e comparar com o número que o resumo do run
   registrou.
5. Se o objetivo era recuperar **uma tabela**, extrair só ela do dump antes:
   `sed -n '/^COPY public.lalamove_orders /,/^\\\.$/p' backup_....sql > so_orders.sql`.

## O drill mensal

`restore-drill.sh` restaura num Postgres limpo e reprova o mês se:

- aparecer erro que **não** seja de ambiente ausente (extensão `pg_cron`/`pgtap`, schema `cron`,
  bootstrap do `public`) — esses são esperados no runner e são listados no log;
- alguma tabela do dump não existir no banco restaurado;
- a contagem de linhas restauradas divergir da que o dump declara nos blocos `COPY`;
- `lalamove_orders`, `drivers` ou `alerts` não estiverem no dump.

Validado localmente em 14/12: dump de teste com 3 tabelas (4 pedidos, 3 motoristas, 250 alertas) →
restore OK, 0 divergências, exit 0; o **mesmo script com o dump truncado** reprova (exit 1, duas tabelas
centrais ausentes).

## Limitações conhecidas

- O dump é **plain-text de `public`**: não inclui `auth`, `storage`, roles, nem configuração de projeto
  (Auth providers, secrets, cron jobs). Recuperar isso é pelo painel/Supabase.
- Sem o secret `SUPABASE_DB_URL` não há backup nenhum. É a dependência número 1 deste mecanismo.
- O artefato expira em 35 dias. Se o dono quiser retenção maior ou cópia em outro storage (S3/R2), é uma
  mudança no workflow — não implementada porque envolve conta e custo.
