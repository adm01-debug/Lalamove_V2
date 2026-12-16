#!/bin/bash
# restore-drill.sh - SC-16: prova, todo mes, que o backup diario (SC-15) volta.
#
# O que faz:
#   1. descomprime o dump;
#   2. restaura num Postgres descartavel (servico do runner, nunca producao);
#   3. compara, tabela por tabela, o numero de linhas carregadas com o numero de
#      linhas de dados que o proprio dump declara nos blocos COPY;
#   4. reprova se aparecer erro que NAO seja de ambiente ausente (extensao,
#      pg_cron, auth) — erro desses significa dump quebrado, nao ambiente.
#
# Uso:
#   RESTORE_DRILL_URL=postgres://user:pass@host:5432/db ./scripts/restore-drill.sh backup.sql.gz
set -euo pipefail

DUMP="${1:?uso: restore-drill.sh <arquivo.sql.gz>}"
URL="${RESTORE_DRILL_URL:?RESTORE_DRILL_URL nao definido}"

TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT

echo "Descomprimindo $DUMP"
zcat "$DUMP" > "$TMP/dump.sql"
SQL="$TMP/dump.sql"
echo "SQL: $(wc -l < "$SQL") linhas, $(du -h "$SQL" | cut -f1)"

psql "$URL" -v ON_ERROR_STOP=1 -q -f "$(dirname "$0")/restore-drill-stub.sql"

echo "Restaurando (erros de ambiente ausente sao tolerados e listados)"
psql "$URL" -v ON_ERROR_STOP=0 -q -f "$SQL" > "$TMP/out.log" 2> "$TMP/err.log" || true
# As FKs para `auth.users` reprovam porque o backup cobre so `public` e o stub
# cria `auth.users` vazio. So podem ser derrubadas depois que as tabelas existem
# (o stub roda antes do dump), senao o proprio stub aborta.
psql "$URL" -v ON_ERROR_STOP=1 -q -c '
  alter table if exists public.contacts drop constraint if exists contacts_owner_id_fkey;
  alter table if exists public.user_preferences drop constraint if exists user_preferences_user_id_fkey;
'

# Erros de ambiente ausente: o runner nao tem pg_cron/pgtap nem o schema cron.
# "schema public already exists" e "extension already exists" sao bootstrap do
# Postgres limpo (o dump recria o que ja nasce criado), nao defeito do dump.
AMBIENTE='extension ".*" is not available|extension ".*" already exists|schema "cron" does not exist|schema "public" already exists|schema "extensions" does not exist|function cron\.|must be superuser|role ".*" does not exist|language "plpgsql"|pgtap|unrecognized configuration parameter'
TOTAL_ERROS=$(grep -cE '(^psql:.*ERROR:|ERROR:)' "$TMP/err.log" || true)
AMBIENTE_ERROS=$(grep -E '(^psql:.*ERROR:|ERROR:)' "$TMP/err.log" | grep -cE "$AMBIENTE" || true)
REAIS=$((TOTAL_ERROS - AMBIENTE_ERROS))

echo "Erros no restore: $TOTAL_ERROS (ambiente ausente: $AMBIENTE_ERROS, reais: $REAIS)"

if [ "$REAIS" -gt 0 ]; then
  echo "--- erros que NAO sao de ambiente ---"
  grep -E '(^psql:.*ERROR:|ERROR:)' "$TMP/err.log" | grep -vE "$AMBIENTE" | head -20
  echo "::error::Restore trouxe $REAIS erro(s) que nao sao de ambiente ausente."
  exit 1
fi

# Verificacao de dados: linha a linha entre o que o dump declara e o que o banco carregou.
# Bloco COPY do pg_dump: "COPY public.tabela (colunas) FROM stdin;" ... "\."
declare -A DECLARADO
tabela_atual=""
while IFS= read -r linha; do
  case "$linha" in
    "COPY public."*" FROM stdin;")
      tabela_atual=$(printf '%s' "$linha" | sed -E 's/^COPY public\.([A-Za-z0-9_]+) .*/\1/')
      DECLARADO["$tabela_atual"]=0
      ;;
    "\\.")
      tabela_atual=""
      ;;
    *)
      if [ -n "$tabela_atual" ]; then
        DECLARADO["$tabela_atual"]=$(( ${DECLARADO["$tabela_atual"]} + 1 ))
      fi
      ;;
  esac
done < "$SQL"

FALHAS=0
COMPARADAS=0
for tabela in "${!DECLARADO[@]}"; do
  esperado=${DECLARADO["$tabela"]}
  obtido=$(psql "$URL" -tAq -c "select count(*) from public.\"$tabela\"" 2>/dev/null || echo "AUSENTE")
  if [ "$obtido" = "AUSENTE" ]; then
    echo "::error::Tabela public.$tabela existe no dump mas nao no banco restaurado."
    FALHAS=$((FALHAS + 1))
  elif [ "$esperado" != "$obtido" ]; then
    echo "::error::public.$tabela: dump declara $esperado linhas, banco restaurado tem $obtido."
    FALHAS=$((FALHAS + 1))
  fi
  COMPARADAS=$((COMPARADAS + 1))
done

echo "Tabelas comparadas: $COMPARADAS, divergencias: $FALHAS"

# Backup sem dado nenhum nao e backup: exige pelo menos as tabelas centrais.
for central in lalamove_orders drivers alerts; do
  if ! printf '%s\n' "${!DECLARADO[@]}" | grep -qx "$central"; then
    echo "::error::Tabela central public.$central ausente do dump."
    FALHAS=$((FALHAS + 1))
  fi
done

if [ "$COMPARADAS" -eq 0 ]; then
  echo "::error::Nenhuma tabela com dados no dump — dump vazio."
  exit 1
fi

if [ "$FALHAS" -gt 0 ]; then
  echo "::error::$FALHAS tabela(s) com divergencia entre dump e restore."
  exit 1
fi

echo "Restore drill OK: $COMPARADAS tabelas, todas com a mesma contagem do dump."

if [ -n "${GITHUB_OUTPUT:-}" ]; then
  {
    echo "tabelas=$COMPARADAS"
    echo "erros_ambiente=$AMBIENTE_ERROS"
  } >> "$GITHUB_OUTPUT"
fi
