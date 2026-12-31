#!/usr/bin/env bash
# Remonta o banco do zero: aplica TODA a cadeia de supabase/migrations em um
# Postgres descartavel com os stubs de replay-stubs.sql. Ver scripts/db/README.md.
#
# Uso:  bash scripts/db/replay.sh
# Com PGHOST (service container do CI) usa aquele servidor, que precisa ser local.
# Sem PGHOST sobe um cluster temporario com initdb e o apaga no fim.
set -euo pipefail
shopt -s nullglob

AQUI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO="$(cd "$AQUI/../.." && pwd)"
MIG="$REPO/supabase/migrations"
EXC="$AQUI/replay-excecoes"
BANCO=replay_migrations
# Ultima migration que le as colunas do Bitrix devolvidas pelos ajustes.
ANCORA_BITRIX=20261231200000_escalonamento_inclui_canal_zapp.sql

TMP="$(mktemp -d)"
PGBIN=""
como_postgres() {
  if [ "$(id -u)" = 0 ]; then runuser -u postgres -- "$@"; else "$@"; fi
}
limpar() {
  if [ -n "$PGBIN" ]; then
    como_postgres "$PGBIN/pg_ctl" -D "$TMP/data" -m immediate stop >/dev/null 2>&1 || true
  fi
  rm -rf "$TMP"
}
trap limpar EXIT

unset PGSERVICE PGHOSTADDR
export PGCLIENTENCODING=UTF8
if [ -z "${PGHOST:-}" ]; then
  PGBIN="$(command -v initdb >/dev/null && dirname "$(command -v initdb)" || ls -d /usr/lib/postgresql/*/bin | sort -V | tail -1)"
  [ "$(id -u)" = 0 ] && chown postgres "$TMP"
  export PGHOST="$TMP" PGPORT="${PGPORT:-55499}" PGUSER=postgres
  como_postgres "$PGBIN/initdb" -D "$TMP/data" -U postgres --auth=trust -E UTF8 --locale=C.UTF-8 >/dev/null
  como_postgres "$PGBIN/pg_ctl" -D "$TMP/data" -l "$TMP/log" -w start \
    -o "-p $PGPORT -k $TMP -c listen_addresses=" >/dev/null
fi
# Este script apaga e recria um banco: nunca contra servidor remoto.
case "$PGHOST" in
  localhost | 127.0.0.1 | ::1 | /*) ;;
  *) echo "PGHOST=$PGHOST nao e local; o replay so roda em Postgres descartavel" >&2; exit 2 ;;
esac

psql -X -q -v ON_ERROR_STOP=1 -d postgres \
  -c "SET client_min_messages = warning" \
  -c "DROP DATABASE IF EXISTS $BANCO" -c "CREATE DATABASE $BANCO"

# aplica ARQUIVO.sql... numa transacao so, como o Apply Migrations faz por arquivo.
aplicar() {
  local args=() f
  for f in "$@"; do args+=(-f "$f"); done
  PGOPTIONS='-c client_min_messages=error' psql -X -q -d "$BANCO" \
    -v ON_ERROR_STOP=1 -v DBNAME="$BANCO" --single-transaction "${args[@]}" >/dev/null 2>"$TMP/erro"
}

aplicar "$AQUI/replay-stubs.sql" || { cat "$TMP/erro"; exit 1; }

total=0 limpas=0 ajustadas=0 puladas=0 problemas=0 limpou=0
problema() {
  problemas=$((problemas + 1))
  echo "::error::$1"
  [ -s "$TMP/erro" ] && grep -E 'ERROR|DETAIL|HINT' "$TMP/erro" | head -5
  return 0
}

# Marcador "exige:" em replay-excecoes: a migration daquele nome depende de uma migration de
# carimbo posterior. O replay aplica as exigidas, nesta ordem, quando chega nesta migration.
aplicadas=" "
ja_aplicada() { case "$aplicadas" in *" $1 "*) return 0 ;; *) return 1 ;; esac; }

# Depuracao: REPLAY_ATE=arquivo.sql para o ensaio no arquivo, deixando o banco de pe para
# consulta. So vale quando o script sobe o proprio cluster (sem PGHOST de fora).
if [ -n "${REPLAY_ATE:-}" ]; then
  limpar() { echo "banco deixado de pe: PGHOST=$PGHOST PGPORT=$PGPORT BANCO=$BANCO"; }
  trap limpar EXIT
fi
parar_em() { [ -n "${REPLAY_ATE:-}" ] && [ "$1" = "$REPLAY_ATE" ]; }

for arquivo in "$MIG"/*.sql; do
  nome="$(basename "$arquivo")"
  if ja_aplicada "$nome"; then
    total=$((total + 1))
    limpas=$((limpas + 1))
    echo "ADIANTADA $nome"
    continue
  fi
  if [ -f "$EXC/$nome" ] && grep -q '^-- exige: ' "$EXC/$nome"; then
    for exigida in $(sed -n 's/^-- exige: //p' "$EXC/$nome" | tr ',' ' '); do
      [ -f "$MIG/$exigida" ] || { problema "$nome exige $exigida, que nao existe"; continue; }
      if ja_aplicada "$exigida"; then continue; fi
      # A exigida leva o proprio ajuste primeiro (a excecao sozinha pode nem ter "-- erro:").
      arquivos=()
      if [ -f "$EXC/$exigida" ] && ! grep -q '^-- exige: ' "$EXC/$exigida"; then
        arquivos=("$EXC/$exigida")
      fi
      arquivos+=("$MIG/$exigida")
      if aplicar "${arquivos[@]}"; then
        aplicadas="$aplicadas$exigida "
        echo "ADIANTADA $exigida (exigida por $nome)"
      else
        echo "--- erro ao aplicar $exigida ---" >&2
        cat "$TMP/erro" >&2
        problema "$nome exige $exigida, que falhou ao aplicar"
      fi
    done
    parar_em "$nome" && exit 0
  fi
  total=$((total + 1))
  # pg_cron, pg_net e vault nao existem no Postgres puro: os schemas sao stubs.
  # A segunda troca faz os blocos "so se houver pg_cron" rodarem, como na producao.
  sed -E -e 's/(CREATE EXTENSION IF NOT EXISTS "?(pg_cron|pg_net|supabase_vault)"?)[^;'\'']*/SELECT 1/I' \
    -e "s/EXISTS \(SELECT 1 FROM pg_extension WHERE extname = 'pg_cron'\)/true/I" \
    "$arquivo" >"$TMP/$nome"
  excecao="$EXC/$nome"

  if aplicar "$TMP/$nome"; then
    limpas=$((limpas + 1))
    aplicadas="$aplicadas$nome "
    [ -f "$excecao" ] && ! grep -q '^-- exige: ' "$excecao" && problema "$nome aplicou limpa: apague a excecao obsoleta ${excecao#"$REPO"/}"
  elif [ ! -f "$excecao" ]; then
    problema "$nome quebra o replay do zero"
  else
    esperado="$(sed -n 's/^-- erro: //p' "$excecao")"
    if [ -z "$esperado" ] || ! grep -qF -- "$esperado" "$TMP/erro"; then
      problema "$nome falhou com erro diferente do registrado ('$esperado')"
    elif ! grep -qvE '^[[:space:]]*(--.*)?$' "$excecao"; then
      puladas=$((puladas + 1))
      echo "PULADA    $nome"
    elif aplicar "$excecao" "$TMP/$nome"; then
      ajustadas=$((ajustadas + 1))
      echo "AJUSTADA  $nome"
    else
      problema "$nome segue quebrando mesmo com o ajuste"
    fi
  fi

  if [ "$nome" = "$ANCORA_BITRIX" ]; then
    limpou=1
    aplicar "$EXC/_limpeza-bitrix.sql" || problema "replay-excecoes/_limpeza-bitrix.sql falhou"
  fi
done

if [ "$limpou" = 0 ]; then
  : >"$TMP/erro"
  problema "migration $ANCORA_BITRIX nao encontrada: _limpeza-bitrix.sql nao rodou"
fi

for excecao in "$EXC"/*.sql; do
  nome="$(basename "$excecao")"
  if [ "$nome" != _limpeza-bitrix.sql ] && [ ! -f "$MIG/$nome" ]; then
    : >"$TMP/erro"
    problema "excecao ${excecao#"$REPO"/} aponta para migration inexistente"
  fi
done

echo
echo "Migrations: $total | limpas: $limpas | ajustadas: $ajustadas | puladas: $puladas | problemas: $problemas"
psql -X -q -At -F' ' -d "$BANCO" <<'SQL'
SELECT 'Schema public:',
  (SELECT count(*) FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relkind IN ('r', 'p') AND NOT relispartition), 'tabelas,',
  (SELECT count(*) FROM pg_proc WHERE pronamespace = 'public'::regnamespace), 'funcoes,',
  (SELECT count(*) FROM pg_policies WHERE schemaname = 'public'), 'policies,',
  (SELECT count(*) FROM cron.job), 'jobs de cron';
SQL

# Informativo: o snapshot e semanal, entao uma divergencia nao reprova.
FOTO="$REPO/inventario/estado/banco.json"
if [ -f "$FOTO" ] && command -v python3 >/dev/null; then
  psql -X -q -At -d "$BANCO" -c "SELECT relname FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relkind IN ('r','p') AND NOT relispartition" >"$TMP/tabelas"
  python3 - "$FOTO" "$TMP/tabelas" <<'PY'
import json, sys
foto = json.load(open(sys.argv[1]))
prod = {t['nome'] for t in foto['tabelas']}
novo = set(open(sys.argv[2]).read().split())
particao = lambda n: n.startswith('tracking_events_')
print(f"Contra a foto de producao de {foto['medido_em']}:")
print('  tabelas so em producao:', ', '.join(sorted(n for n in prod - novo if not particao(n))) or 'nenhuma')
print('  tabelas so no replay:  ', ', '.join(sorted(novo - prod)) or 'nenhuma')
PY
fi

[ "$problemas" = 0 ]
