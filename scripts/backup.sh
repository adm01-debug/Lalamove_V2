#!/bin/bash
# backup.sh - Lalamove Guardian
#
# SC-15 / SC-D8: este script existia desde o inicio e NADA o executava — o job
# `backup` de .github/workflows/backup-diario.yml e o disparador. Antes ele
# dependia de `supabase db dump`, que exige o CLI do Supabase e o login do
# projeto: nada disso existe num runner do GitHub. Agora usa `pg_dump` direto na
# `SUPABASE_DB_URL` (o mesmo secret que o coletor de snapshot ja usa) e falha
# alto se o dump sair vazio ou incompleto.
#
# Uso:
#   SUPABASE_DB_URL=postgres://... ./scripts/backup.sh [diretorio]
#   BACKUP_RETENTION_DAYS=7 (padrao)
set -euo pipefail

BACKUP_DIR="${1:-./backups}"
RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-7}"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
BACKUP_FILE="$BACKUP_DIR/backup_$TIMESTAMP.sql.gz"

if [ -z "${SUPABASE_DB_URL:-}" ]; then
  echo "::error::SUPABASE_DB_URL nao definido — sem ele nao ha backup."
  exit 1
fi

mkdir -p "$BACKUP_DIR"

echo "Iniciando backup em $BACKUP_FILE"

# `--schema=public` cobre os dados e o schema da aplicacao. `auth` e `storage`
# sao gerenciados pelo Supabase e vem no backup nativo do plano; dumpar aqui
# exigiria privilegio que a URL de pooler nao tem.
if ! pg_dump "$SUPABASE_DB_URL"       --schema=public       --no-owner       --no-privileges       --format=plain     | gzip -9 > "$BACKUP_FILE"; then
  echo "::error::pg_dump falhou."
  rm -f "$BACKUP_FILE"
  exit 1
fi

# Dump truncado e pior que dump nenhum: da a impressao de que existe backup.
BYTES=$(wc -c < "$BACKUP_FILE")
if [ "$BYTES" -lt 1024 ]; then
  echo "::error::Backup com $BYTES bytes — suspeito de truncado. Descartado."
  rm -f "$BACKUP_FILE"
  exit 1
fi

# Prova de que o gzip e integro (gzip -t le tudo).
if ! gzip -t "$BACKUP_FILE"; then
  echo "::error::Backup corrompido (gzip -t falhou). Descartado."
  rm -f "$BACKUP_FILE"
  exit 1
fi

# Prova de que o conteudo e um dump de verdade: precisa ter as tabelas centrais.
# Descomprime uma vez para um arquivo temporario: `zcat | grep -q` faz o grep
# sair no primeiro acerto e o zcat morrer de SIGPIPE, o que sob `pipefail`
# devolve falha em todo backup valido - o dump era descartado sempre.
DUMP_TMP=$(mktemp)
trap 'rm -f "$DUMP_TMP"' EXIT
zcat "$BACKUP_FILE" > "$DUMP_TMP"

TABELAS_CENTRAIS=0
for tabela in lalamove_orders drivers alerts; do
  if grep -q "CREATE TABLE public.$tabela" "$DUMP_TMP"; then
    TABELAS_CENTRAIS=$((TABELAS_CENTRAIS + 1))
  fi
done
if [ "$TABELAS_CENTRAIS" -lt 2 ]; then
  echo "::error::Backup nao contem as tabelas centrais ($TABELAS_CENTRAIS de 3). Descartado."
  rm -f "$BACKUP_FILE"
  exit 1
fi

echo "Backup completo: $BACKUP_FILE ($(du -h "$BACKUP_FILE" | cut -f1), $TABELAS_CENTRAIS/3 tabelas centrais)"

REMOVIDOS=$(find "$BACKUP_DIR" -name "backup_*.sql.gz" -mtime +"$RETENTION_DAYS" -print -delete | wc -l)
echo "Backups com mais de $RETENTION_DAYS dias removidos: $REMOVIDOS"

# Saida para o job: o nome do arquivo e o tamanho, para o resumo do run.
if [ -n "${GITHUB_OUTPUT:-}" ]; then
  {
    echo "arquivo=$(basename "$BACKUP_FILE")"
    echo "bytes=$BYTES"
  } >> "$GITHUB_OUTPUT"
fi
