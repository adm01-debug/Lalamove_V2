#!/usr/bin/env bash
# Harness de validacao SQL para o trigger geo_evaluate_tracking.
#
# O ci.yml roda este script no job que tem service container de Postgres (por isso
# o ramo EXTERNAL_PG abaixo); sem CI, ele sobe o Postgres por docker. Em qualquer
# um dos modos nada toca producao.
# Sobe um postgres:16-alpine descartavel, carrega stubs + funcoes REAIS extraidas
# das migrations + a fixture de trajeto, e roda supabase/tests/02_scenarios.sql.
#
# Uso:  bash supabase/tests/run.sh
# Requer: docker  OU  psql + PGHOST/PGPORT/PGUSER/PGPASSWORD (service container do CI)
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO="$(cd "$HERE/../.." && pwd)"
MIG="$REPO/supabase/migrations"
CONT="pg_lalamove_validate_$$"
PORT="${PG_TEST_PORT:-55433}"

# No CI existe um service container do Postgres: basta apontar PGHOST e nao ha docker.
EXTERNAL_PG=0
if [ -n "${PGHOST:-}" ]; then EXTERNAL_PG=1; fi

cleanup() { [ "$EXTERNAL_PG" = 1 ] || docker rm -f -v "$CONT" >/dev/null 2>&1 || true; }
trap cleanup EXIT

# --- 1. regenera 01_functions.sql a partir das migrations ------------------
# Copia os blocos literais para garantir que o teste exercita o codigo real, e
# nao uma parafrase que pode divergir.
python3 - "$MIG" "$HERE" <<'PY'
import sys, pathlib, re
mig, here = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
FIM = re.compile(r'\$[A-Za-z_]*\$;\s*$')

def block(path, name):
    """Do 'CREATE OR REPLACE FUNCTION public.<name>' ate o terminador '$$;'."""
    lines = (mig / path).read_text(encoding='utf-8').split('\n')
    marker = 'CREATE OR REPLACE FUNCTION public.' + name + '('
    start = next(i for i, l in enumerate(lines) if l.startswith(marker))
    out = []
    for l in lines[start:]:
        out.append(l)
        if FIM.search(l):
            break
    return '\n'.join(out)

def privileges(path, name):
    """REVOKE/GRANT da funcao, das linhas que seguem o corpo ate o proximo
    CREATE OR REPLACE FUNCTION. Sem isso o teste leria o privilegio default
    (PUBLIC) e nao o que a migration realmente aplica."""
    lines = (mig / path).read_text(encoding='utf-8').split('\n')
    marker = 'CREATE OR REPLACE FUNCTION public.' + name + '('
    start = next(i for i, l in enumerate(lines) if l.startswith(marker))
    end = start
    for i, l in enumerate(lines[start:], start):
        if FIM.search(l):
            end = i
            break
    out = []
    for l in lines[end + 1:]:
        if l.startswith('CREATE OR REPLACE FUNCTION'):
            break
        if l.startswith(('REVOKE', 'GRANT')):
            out.append(l)
    return '\n'.join(out)

FOUNDATION = '20261122130100_geo_foundation.sql'
JOBQUEUE = '20261122120200_job_queue_system.sql'
# ETA aponta para a ultima migration que redefine geo_evaluate_tracking.
# 20261122131000 e apenas a versao original; 20261231120000 traz o vocabulario
# de status live; testar a antiga esconderia a regra que roda em producao.
# (A recuperacao #1197 apontava para 20261128230000, que perdeu v_notify_del/
# v_driver_name — a 20261231120000 e posterior e mantem ambos.)
ETA = '20261231120000_geo_status_live_vocabulary.sql'
PROCJOB = '20261231140000_process_job_queue_stale_attempts.sql'
# Lockout de login (etapa 184): as duas RPCs que o front chama e o reset de sucesso.
LOCKOUT = '20260109204414_4f9e55d1-a4a0-41ad-b2c3-e7bc13f39347.sql'
# Etapa 234: versao canonica (ACTIVE/ENDED) do encerramento de tracking.
OPTEND = '20261208140100_tracking_status_normalizacao.sql'
CLEAR = '20251231132341_0338fc6c-b0df-47d7-8654-d5a5f4795c13.sql'
# DT-11 (item 718): add_job/enfileirar_job com p_run_at (agendamento).
AGENDA = '20261219120000_agenda_job_para_o_futuro.sql'
# A reconciliacao (era 20270111090000) recria `enfileirar_job` com 6 args e da
# DROP na sobrecarga de 4 ? as duas precisam entrar na mesma ordem, senao o
# 01_functions.sql fica com o GRANT apontando para uma assinatura ja removida.
AGENDA_RECONCILIA = '20261224230000_enfileirar_job_reconcilia_agenda_e_metadata.sql'
# DT-12 (item 719): entrega do webhook de status e alerta de job que falhou.
WEBHOOKJOB = '20261219140000_webhook_status_de_job.sql'

parts = ['-- GERADO por supabase/tests/run.sh — nao editar a mao.',
         '-- Funcoes reais copiadas das migrations, sem alteracao de logica.', '']
for fn, src in [('geo_haversine_m', FOUNDATION),
                ('geo_point_to_segment_m', FOUNDATION),
                ('geo_point_to_polyline_m', FOUNDATION),
                ('geo_emit_event', FOUNDATION),
                ('add_job', AGENDA),
                ('mark_job_failed', JOBQUEUE),
                ('enfileirar_job', AGENDA),
                ('retry_job', '20261231130000_retry_job_manual.sql'),
                ('process_job_queue', PROCJOB),
                ('geo_evaluate_tracking', ETA),
                ('end_order_tracking', OPTEND),
                ('check_login_lockout_v2', LOCKOUT),
                ('record_failed_login_v2', LOCKOUT),
                ('clear_login_attempts', CLEAR),
                ('entregar_webhook_status_job', WEBHOOKJOB),
                ('registrar_alerta_status_job', WEBHOOKJOB)]:
    txt = block(src, fn)
    # O harness nao cria os roles anon/authenticated (nao tem RLS): o REVOKE da
    # migration nao e logica da funcao e derrubaria o carregamento.
    txt = '\n'.join(l for l in txt.split('\n') if not l.startswith('REVOKE ALL ON FUNCTION'))
    parts += [f'-- {fn} <- {src}', txt, '']
# Privilegios so do retry_job: as demais funcoes tem REVOKE FROM PUBLIC, anon,
# authenticated e o harness carrega como superuser, sem precisar delas.
parts += ['-- privilegios de retry_job (REVOKE/GRANT reais da migration)',
          privileges('20261231130000_retry_job_manual.sql', 'retry_job'), '']
parts += ['-- privilegios de add_job/enfileirar_job (REVOKE/GRANT reais da migration)',
          privileges(AGENDA, 'add_job'),
          privileges(AGENDA_RECONCILIA, 'enfileirar_job'), '']
(here / '01_functions.sql').write_text('\n'.join(parts) + '\n', encoding='utf-8')
print('01_functions.sql regenerado a partir das migrations')
# get_next_jobs real fica fora de 01_functions.sql: 02_scenarios.sql troca a
# funcao por um stub para exercitar o laco do dispatcher e o stub nao tem o
# default de p_limit (CREATE OR REPLACE nao remove default). O teste de
# agendamento (agenda_job.test.sql) recarrega a versao real a partir daqui.
(here / '06_get_next_jobs_real.sql').write_text(
    '-- GERADO por supabase/tests/run.sh — get_next_jobs real de ' + JOBQUEUE + '.\n'
    + 'DROP FUNCTION IF EXISTS public.get_next_jobs(integer, text[]);\n'
    + block(JOBQUEUE, 'get_next_jobs') + '\n', encoding='utf-8')
print('06_get_next_jobs_real.sql gerado')
PY

# --- 2. carrega a fixture num formato consultavel ---------------------------
python3 - "$HERE" <<'PY'
import sys, json, pathlib
here = pathlib.Path(sys.argv[1])
f = json.loads((here / 'fixtures' / 'route_curitiba_geo.json').read_text(encoding='utf-8'))
# `route_curitiba.json` (formato `points`) pertence ao replay do job-worker
# (supabase/functions/job-worker/route-fixture-replay.test.ts), que termina em outro
# ponto da cidade. Este harness usa `route_curitiba_geo.json`, cujo ultimo ponto e a
# entrega do cenario 8 (obrigatorio para o bloco de ENTREGA do trigger).
pts = f.get('route') or f.get('points')
assert pts and len(pts) == 40, f"fixture deve ter 40 pontos, tem {len(pts or [])}"
rota = json.dumps([{'lat': p['lat'], 'lng': p['lng']} for p in pts], ensure_ascii=False)
sql = (
    'CREATE TABLE IF NOT EXISTS public.fixture_route_curitiba (rota jsonb NOT NULL);\n'
    f"INSERT INTO public.fixture_route_curitiba (rota) VALUES ('{rota}'::jsonb);\n"
)
(here / '03_fixture.sql').write_text(sql, encoding='utf-8')
print('03_fixture.sql gerado a partir de fixtures/route_curitiba_geo.json (%d pontos)' % len(pts))
PY

# --- 2b. extrai as policies RLS reais das migrations (AT-12) ----------------
# O teste negativo precisa das policies de producao, nao de uma parafrase.
# Copia todo CREATE POLICY de public.<tabela alvo> ate o ';' de fim de comando,
# pulando linhas de comentario '--'.
python3 - "$MIG" "$HERE" <<'PY'
import sys, pathlib, re
mig, here = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])

TABELAS = ('active_tracking', 'tracking_events', 'alerts', 'alerts_sent',
           'lalamove_orders', 'lalamove_stops', 'drivers', 'driver_approval_queue',
           'driver_incidents', 'lalamove_status_history')
# DROP tambem: sem os DROP das migrations de correcao, policies permissivas
# antigas sobrevivem e o teste acusaria um vazamento que a producao ja fechou.
alvo = re.compile(r'^(?:CREATE|DROP) POLICY\b.*?\bON public\.(' + '|'.join(TABELAS) + r')\b', re.I)
# RBAC: ha policies dessas tabelas que quebram a linha antes do ON.
rbac = re.compile(r'^(CREATE|DROP) POLICY (?:IF EXISTS )?("[^"]+"|\w+)\s+ON public\.'
                  r'(user_roles|permissions|role_permissions)\b', re.I)

out = ['-- GERADO por supabase/tests/run.sh — nao editar a mao.',
       '-- Policies RLS reais, copiadas das migrations na ordem dos arquivos.', '']
for path in sorted(mig.glob('*.sql')):
    lines = path.read_text(encoding='utf-8', errors='replace').split('\n')
    i = 0
    while i < len(lines):
        linha = lines[i]
        if alvo.match(linha.strip()):
            out.append(f'-- {path.name}:{i + 1}')
            inicio = len(out)
            while True:
                out.append(lines[i])
                if lines[i].rstrip().endswith(';'):
                    break
                i += 1
            # O harness roda sobre banco que pode ja ter as policies (rodada repetida no
            # mesmo Postgres): sem o DROP antes, um CREATE da propria migration derruba tudo.
            m = re.match(r'\s*CREATE POLICY (?:IF NOT EXISTS )?("[^"]+"|\w+)', out[inicio], re.I)
            if m:
                out.insert(inicio, f'DROP POLICY IF EXISTS {m[1]} ON public.{alvo.match(linha.strip())[1]};')
            out.append('')
        elif linha.strip().upper().startswith(('CREATE POLICY', 'DROP POLICY')):
            fim = i
            while not lines[fim].split('--')[0].rstrip().endswith(';'):
                fim += 1
            m = rbac.match(' '.join(l.split('--')[0].strip() for l in lines[i:fim + 1]))
            if m:
                out.append(f'-- {path.name}:{i + 1}')
                # CREATE condicional (DO ... IF NOT EXISTS) sai daqui sem a
                # condicao; o DROP antes evita "policy already exists".
                if m[1].upper() == 'CREATE':
                    out.append(f'DROP POLICY IF EXISTS {m[2]} ON public.{m[3]};')
                out += lines[i:fim + 1] + ['']
            i = fim
        i += 1
if not out[2:]:
    raise SystemExit('nenhuma policy RLS encontrada nas migrations — alvo do gerador errado?')
(here / '05_policies_rls.sql').write_text('\n'.join(out) + '\n', encoding='utf-8')
print('05_policies_rls.sql gerado com %d policies' % sum(1 for l in out if l.startswith('-- ') and '.sql:' in l))
PY

# --- 2c. funcoes reais, RLS ligada e GRANT nas tabelas do teste ------------
python3 - "$MIG" "$HERE" <<'PY'
import sys, pathlib
mig, here = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])

TABELAS = ('active_tracking', 'tracking_events', 'alerts', 'alerts_sent',
           'lalamove_orders', 'lalamove_stops', 'drivers', 'driver_approval_queue',
           'driver_incidents', 'lalamove_status_history',
           'user_roles', 'permissions', 'role_permissions')

def funcao(arquivo, nome):
    """Do 'CREATE OR REPLACE FUNCTION public.<nome>(' ate o ';' depois do corpo $...$."""
    lines = (mig / arquivo).read_text(encoding='utf-8', errors='replace').split('\n')
    marca = 'create or replace function public.' + nome + '('
    start = next(i for i, l in enumerate(lines) if l.lower().startswith(marca))
    bloco = []
    for l in lines[start:]:
        bloco.append(l)
        if len(re.findall(r'\$[A-Za-z_]*\$', '\n'.join(bloco))) >= 2 and l.rstrip().endswith(';'):
            return '\n'.join(bloco)

import re
# is_aal2 so existe porque policies antigas de user_roles (depois removidas) a citam.
funcoes = '\n'.join(funcao(a, n) for a, n in [
    ('20260712210653_6e89d2ad-c5be-4089-8af5-661a47ae8899.sql', 'has_role'),
    ('20260516112923_4931320e-6f67-4667-8eae-490bb7d9564c.sql', 'is_aal2'),
    ('20261203190000_user_roles_gestao_com_mfa.sql', 'current_aal2'),
])

tabelas_sql = ',\n    '.join(f"'{t}'" for t in TABELAS)
extra = f"""
-- has_role()/is_aal2()/current_aal2() reais, sem alteracao de logica.
{funcoes}
-- O teste mede a RLS, nao a falta de GRANT: anon e authenticated recebem
-- EXECUTE em has_role e DML nas tabelas, como no Supabase de producao.
-- auth.uid() vive no schema auth: no Supabase, anon e authenticated tem USAGE nele.
GRANT USAGE ON SCHEMA auth TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO anon, authenticated, service_role;

DO $rls$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    {tabelas_sql}
  ] LOOP
    IF to_regclass('public.' || t) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
      EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO anon, authenticated, service_role', t);
    END IF;
  END LOOP;
END $rls$;
"""
# As funcoes tem de existir ANTES das policies: varias delas chamam
# has_role(auth.uid(), 'admin') e o corpo da policy e validado no CREATE.
gerado = (here / '05_policies_rls.sql').read_text(encoding='utf-8')
policies = gerado.split('\n', 2)[2]
(here / '05_policies_rls.sql').write_text(
    '-- GERADO por supabase/tests/run.sh — nao editar a mao.\n' + extra + '\n' + policies,
    encoding='utf-8')
print('05_policies_rls.sql: has_role + RLS ligada')
PY

# --- 3. sobe o Postgres descartavel (ou usa o service container do CI) -----
run_sql() {
  if [ "$EXTERNAL_PG" = 1 ]; then
    psql -q -v ON_ERROR_STOP=1 -f - "$@"
  else
    docker exec -i "$CONT" psql -U postgres -q -v ON_ERROR_STOP=1 -f - "$@"
  fi
}

if [ "$EXTERNAL_PG" = 1 ]; then
  echo "usando Postgres externo em $PGHOST:${PGPORT:-5432}"
  # Uma checagem so perdia a corrida: o container do service passa pelo init
  # (server stopped) e o job comeca antes do segundo start, com "Postgres
  # externo nao respondeu" mesmo com o banco bom.
  for _ in $(seq 1 60); do
    if pg_isready -q 2>/dev/null; then break; fi
    sleep 1
  done
  pg_isready -q || { echo "Postgres externo nao respondeu"; exit 1; }
else
  echo "subindo $CONT (postgres:16-alpine na porta $PORT)..."
  docker run -d --rm --name "$CONT" -e POSTGRES_PASSWORD=x -p "$PORT:5432" postgres:16-alpine >/dev/null
  for _ in $(seq 1 60); do
    if docker exec "$CONT" pg_isready -U postgres -q 2>/dev/null; then break; fi
    sleep 1
  done
  docker exec "$CONT" pg_isready -U postgres -q || { echo "Postgres nao subiu"; exit 1; }
fi

# --- 4. roda stubs -> funcoes -> fixture -> cenarios ----------------------
# geo_functions.test.sql vinha do job "Geo geometry SQL tests" da main; entrou
# aqui para que a consolidacao dos jobs geo nao perca os 7 asserts de geometria.
for f in 00_stubs.sql 01_functions.sql 05_policies_rls.sql 03_fixture.sql 02_scenarios.sql; do
  echo "--- $f"
  run_sql < "$HERE/$f"
done

# Geo geometry: os 7 asserts que rodavam no job "Geo geometry SQL tests" da main.
# GEO_ONLY=1 permite um job dedicado que roda so a geometria.
if [ "${GEO_ONLY:-0}" = "1" ]; then
  echo "--- geo_functions.test.sql (somente geometria)"
  run_sql < "$HERE/geo_functions.test.sql"
  echo "OK — geometria"
  exit 0
fi

echo "--- geo_functions.test.sql"
run_sql < "$HERE/geo_functions.test.sql"

# Casos do trigger geo que ficaram sem cobertura na etapa 225 (chegou exige 2
# ciclos, aviso de entrega ligado/desligado, pedido sem coordenada, geometria
# de rota e desvio). Ver docs/ci/AUDITORIA_BRANCHES.md, revisao 2026-12-13.
echo "--- geo_trigger_recuperado.test.sql (geometria de rota e desvio)"
run_sql < "$HERE/geo_trigger_recuperado.test.sql"

# Retry manual da Fila de Jobs (retry_job). Roda aqui porque reaproveita o
# Postgres descartavel e as tabelas de 00_stubs.sql.
echo "--- retry_job.test.sql"
run_sql < "$HERE/retry_job.test.sql"

# DT-11 (item 718): job agendado para o futuro via add_job/enfileirar_job.
# Devolve o get_next_jobs real (02_scenarios.sql o substituiu por um stub).
echo "--- 06_get_next_jobs_real.sql"
run_sql < "$HERE/06_get_next_jobs_real.sql"
echo "--- agenda_job.test.sql"
run_sql < "$HERE/agenda_job.test.sql"
# DT-12 (item 719): o desfecho do job (COMPLETED/FAILED) alimenta a tela de
# Alertas e entregou o webhook de status. net.http_post vira tabela-sombra
# dentro do proprio teste.
echo "--- webhook_status_job.test.sql"
run_sql < "$HERE/webhook_status_job.test.sql"

# RPC de transicao + historico do webhook. Banco proprio (enum e historico reais);
# o default privilege imita o Supabase, que da EXECUTE direto a anon/authenticated.
echo "--- transicao_status_pedido.test.sql"
{
  printf '%s\n' 'DROP DATABASE IF EXISTS lalamove_transicao;' 'CREATE DATABASE lalamove_transicao;' \
    '\c lalamove_transicao' \
    'ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO anon, authenticated, service_role;'
  cat "$MIG/20261226161603_transicao_status_pedido_atomica.sql" "$HERE/transicao_status_pedido.test.sql"
} | run_sql

# O telefone digitado num pedido nao some. Banco proprio; a migration entra duas vezes.
echo "--- telefone_digitado.test.sql"
{
  cat "$HERE/telefone_digitado.setup.sql" \
    "$MIG/20270110009500_telefone_digitado_fica_no_pedido.sql" \
    "$MIG/20270110009500_telefone_digitado_fica_no_pedido.sql" \
    "$HERE/telefone_digitado.test.sql"
  # O setup conectou no banco proprio: volta para a base para os testes seguintes.
  printf '\\connect :DBNAME\n'
} | run_sql -v DBNAME="${PGDATABASE:-postgres}"

# RPCs de Metricas de Entregas e Mapa de Calor, sobre a migration real e o
# mesmo fixture do vitest de paridade. Banco proprio (ver o setup).
echo "--- agregados_de_entrega.test.sql"
{
  cat "$HERE/agregados_de_entrega.setup.sql" "$MIG/20261226161604_agregados_de_entrega_no_banco.sql"
  printf 'SET teste.fixture = $fx$'
  cat "$HERE/fixtures/agregados_de_entrega.json"
  printf '$fx$;\n'
  cat "$HERE/agregados_de_entrega.test.sql"
} | run_sql

# AT-12: suite negativa de RLS. Roda por ultimo porque liga RLS nas tabelas
# (05_policies_rls.sql), o que mudaria o resultado dos cenarios acima caso
# rodasse antes; os cenarios rodam como superusuario e nao sao afetados.
echo "--- 04_rls_negativa.sql"
run_sql < "$HERE/04_rls_negativa.sql"

# Telefone e visoes de operador: a base do 00_stubs.sql nao tem visao nem papel, entao o setup monta o
# minimo, as duas migrations entram (cada uma duas vezes) e a conferencia falha se o telefone, o payload
# bruto ou a tabela inteira voltarem a ser legiveis para quem consulta. Banco proprio. A volta roda pelo
# caminho real de supabase/rollbacks; o psql do `docker exec` nao ve o repositorio, entao o run.sh copia o
# arquivo para dentro do container e passa o caminho em `fila_volta`.
echo "--- telefone_e_visoes_de_operador.test.sql"
# Dentro do container o `docker exec` nao ve o repositorio: a volta vai copiada para /tmp.
TELEFONE_VOLTA="/tmp/lala_volta_20270110023000.sql"
if [ "$EXTERNAL_PG" = 1 ]; then
  TELEFONE_VOLTA="$HERE/../rollbacks/20270110023000_telefones_e_visoes_de_operador.sql"
else
  docker exec -i "$CONT" sh -c "cat > $TELEFONE_VOLTA" \
    < "$HERE/../rollbacks/20270110023000_telefones_e_visoes_de_operador.sql"
fi
{
  cat "$HERE/telefone_e_visoes_de_operador.setup.sql"
  for m in 20270110024000_alerta_enviado_sem_telefone_cru 20270110023000_telefones_e_visoes_de_operador 20270110021000_telefone_por_papel_demais_leituras 20270110025000_observacoes_das_visoes_mascaradas; do
    cat "$MIG/$m.sql" "$MIG/$m.sql"
  done
  cat "$HERE/telefone_e_visoes_de_operador.test.sql"
} | run_sql -v fila_volta="$TELEFONE_VOLTA"

# E167: arquivar e da gerencia, o operador nao arquiva nem desarquiva, e o desfazer do
# 20261230140000 nao retira as colunas quando ha arquivamento. A volta e rodada solta,
# como o conferente roda.
echo "--- arquiva_pedido_so_gerencia.test.sql"
ARQUIVA_VOLTA="/tmp/lala_volta_20261230140000.sql"
ARQUIVA_TMP="/tmp/lala_volta_20261230140000.filtrado.sql"
if [ "$EXTERNAL_PG" = 1 ]; then
  ARQUIVA_VOLTA="$HERE/../rollbacks/20261230140000_pedido_arquiva_em_vez_de_apagar.sql"
else
  docker exec -i "$CONT" sh -c "cat > $ARQUIVA_VOLTA" \
    < "$HERE/../rollbacks/20261230140000_pedido_arquiva_em_vez_de_apagar.sql"
fi
for m in "$MIG/20261230140000_pedido_arquiva_em_vez_de_apagar.sql" "$MIG/20261230140000_pedido_arquiva_em_vez_de_apagar.sql" "$HERE/../rollbacks/20261230140000_pedido_arquiva_em_vez_de_apagar.sql" "$HERE/../rollbacks/20261230140000_pedido_arquiva_em_vez_de_apagar.sql" "$MIG/20261230140000_pedido_arquiva_em_vez_de_apagar.sql" "$HERE/../rollbacks/20261230140000_pedido_arquiva_em_vez_de_apagar.sql"; do
  sed "s#\\\\i supabase/rollbacks/20261230140000_pedido_arquiva_em_vez_de_apagar.sql#\\\\i $ARQUIVA_VOLTA#" "$HERE/arquiva_pedido_so_gerencia.test.sql" > "$ARQUIVA_TMP"
  cat "$HERE/arquiva_pedido_so_gerencia.setup.sql" "$m" "$ARQUIVA_TMP" | run_sql
done
# Mural 9225: o desfazer do 20270110017000 tem de recusar de verdade. O conferente roda os arquivos de
# desfazer sem `--single-transaction`, entao o isolamento tem de vir do proprio arquivo, com BEGIN/COMMIT:
# quando o desfazer para no meio, o que ja rodou volta atras em vez de ficar aplicado pela metade.
# A prova e o estado que este desfazer deixa nas visoes (security_invoker=true), que nao passa pelo
# laco da 20270110023000 visto acima. Sem transacao, a primeira visao ficaria em true mesmo com o erro.
echo "--- desfazer_em_transacao.test.sql"
VOLTA_SOLTA="/tmp/lala_volta_017000.sql"
if [ "$EXTERNAL_PG" = 1 ]; then
  VOLTA_SOLTA="$HERE/../rollbacks/20270110017000_visoes_e_telefone_por_papel.sql"
else
  docker exec -i "$CONT" sh -c "cat > $VOLTA_SOLTA" \
    < "$HERE/../rollbacks/20270110017000_visoes_e_telefone_por_papel.sql"
fi
{
  # Estado conhecido antes: false, que e o que a subida deixa.
  echo "ALTER VIEW public.orders_operator_view SET (security_invoker = false);"
  echo "ALTER VIEW public.drivers_safe_view SET (security_invoker = false);"
  echo "\\echo 'desfazer: recusa sem transacao solta'"
  # Sem o `ON_ERROR_STOP` do laco: o desfazer vai parar no meio de proposito, como faria um operador.
  echo "\\set ON_ERROR_STOP off"
  echo "\\ir $VOLTA_SOLTA"
  echo "\\set ON_ERROR_STOP on"
  # `notification_messages` e o ultimo nome da lista: a primeira visao ja foi mudada quando o erro chega.
  echo "DO \$\$ BEGIN"
  echo "  IF to_regclass('public.notification_messages') IS NOT NULL THEN"
  echo "    RAISE EXCEPTION 'o desfazer nao parou no meio: o caso de prova deixou de existir';"
  echo "  END IF;"
  echo "  IF EXISTS (SELECT 1 FROM pg_class c WHERE c.oid = 'public.orders_operator_view'::regclass"
  echo "               AND coalesce(array_to_string(c.reloptions, ','), '') LIKE '%security_invoker=true%') THEN"
  echo "    RAISE EXCEPTION 'desfazer abortado deixou a primeira visao mudada: falta BEGIN/COMMIT no arquivo';"
  echo "  END IF;"
  echo "  RAISE NOTICE 'OK: desfazer recusado volta atras inteiro';"
  echo "END \$\$;"
  echo "ALTER VIEW public.orders_operator_view SET (security_invoker = true);"
  echo "ALTER VIEW public.drivers_safe_view SET (security_invoker = true);"
} | run_sql

# corrida do Loggi de ponta a ponta: as duas migrations aplicadas duas vezes (subida e segunda
# passada) num banco proprio, com barramento de eventos, pg_cron, Vault e pg_net em forma.
echo "--- corrida_loggi.test.sql"
{
  cat "$HERE/corrida_loggi.setup.sql"
  for m in 20270110026000_corrida_loggi_ponta_a_ponta 20270110026100_stops_sem_select_de_tabela; do
    cat "$MIG/$m.sql" "$MIG/$m.sql"
  done
  cat "$HERE/corrida_loggi.test.sql"
  # O setup conectou no banco proprio: volta para a base para os testes seguintes.
  printf '\\connect :DBNAME\n'
} | run_sql -v DBNAME="${PGDATABASE:-postgres}"

# E166: cancelar/editar pedido, editar/aprovar motorista e configurar exigem papel E 2FA. Banco
# proprio, estrutura igual a producao (lal/usuarios, has_role lendo user_roles, current_aal2 lendo
# o 'aal' do JWT). A migration nova e aplicada duas vezes (idempotencia). O teste abre e fecha a
# transacao via RUN_TX, para o ON_ERROR_STOP=1 do run_sql nao abortar em RECUSA.
echo "--- papel_e_segundo_fator.test.sql"
{
  cat "$HERE/papel_e_segundo_fator.setup.sql"
    cat "$MIG/20270101120200_aprovacao_motorista_papel_igual_a_main.sql" "$MIG/20270101120200_aprovacao_motorista_papel_igual_a_main.sql"
  # O setup conectou no banco proprio: volta para a base para os testes seguintes.
  printf '\\connect :DBNAME\n'
} | run_sql -v DBNAME="${PGDATABASE:-postgres}"
RUN_TX=1 run_sql -v RUN_TX=1 -d lalamove_papel_mfa -f - < "$HERE/papel_e_segundo_fator.test.sql"
# E167: depois da 20270101120000 nenhum papel apaga pedido, motorista ou parada em aal1 nem em
# aal2; a correcao e a insercao de parada continuam. Banco proprio, como o de arquivamento.
echo "--- stops_sem_delete.test.sql"
STOPS_VOLTA="/tmp/lala_volta_20270101120000.sql"
if [ "$EXTERNAL_PG" = 1 ]; then
  STOPS_VOLTA="$HERE/../rollbacks/20270101120000_stops_sem_delete.sql"
else
  docker exec -i "$CONT" sh -c "cat > $STOPS_VOLTA" \
    < "$HERE/../rollbacks/20270101120000_stops_sem_delete.sql"
fi
sed "s#\\i supabase/rollbacks/20270101120000_stops_sem_delete.sql#\\i $STOPS_VOLTA#" \
  "$HERE/stops_sem_delete.test.sql" > /tmp/lala_stops_sem_delete.filtrado.sql
{
  cat "$HERE/stops_sem_delete.setup.sql"
  cat "$MIG/20270101120000_stops_sem_delete.sql"
  cat /tmp/lala_stops_sem_delete.filtrado.sql
  printf '\\connect :DBNAME\n'
} | run_sql -v DBNAME="${PGDATABASE:-postgres}"

# E167: nenhum papel apaga dado de pessoa direto; arquivar move a linha inteira para o arquivo.
echo "--- nada_de_dado_de_pessoa_se_apaga.test.sql"
{
  cat "$HERE/nada_de_dado_de_pessoa_se_apaga.setup.sql"
  cat "$MIG/20270110170000_nada_de_dado_de_pessoa_se_apaga.sql"
  cat "$HERE/nada_de_dado_de_pessoa_se_apaga.test.sql"
  printf '\\connect :DBNAME\n'
} | run_sql -v DBNAME="${PGDATABASE:-postgres}"

# E167: registro de acesso (bloqueios, liberados, tentativas, sessoes de segundo fator, aparelhos e avisos)
# so sai da tabela viva depois de copiado para o arquivo. Aplica, repete, desfaz e reaplica.
echo "--- registro_de_acesso_arquiva.test.sql"
{
  cat "$HERE/nada_de_dado_de_pessoa_se_apaga.setup.sql"
  cat "$HERE/registro_de_acesso_arquiva.setup.sql"
  cat "$MIG/20261226210000_pausa_rotinas_de_expurgo.sql"
  cat "$MIG/20270110170000_nada_de_dado_de_pessoa_se_apaga.sql"
  cat "$MIG/20270110180000_registro_de_acesso_arquiva_antes_de_sair.sql"
  cat "$MIG/20270110180000_registro_de_acesso_arquiva_antes_de_sair.sql"
  cat "$HERE/../rollbacks/20270110180000_registro_de_acesso_arquiva_antes_de_sair.sql"
  cat "$MIG/20270110180000_registro_de_acesso_arquiva_antes_de_sair.sql"
  cat "$HERE/registro_de_acesso_arquiva.test.sql"
  printf '\\connect :DBNAME\n'
} | run_sql -v DBNAME="${PGDATABASE:-postgres}"

# E105: telefone por papel nas cinco visoes (drivers, pedidos, paradas, mensagens e alerts).
# Banco proprio lalamove_telefone_por_papel (o setup conecta nele). Aplica o pacote das visoes
# na ordem em que a producao o recebeu (009000 visoes de parada/mensagens; 021000 mascaras de
# texto/json; 023000 visoes de operador; 024000 alerts sem telefone cru; 025000 observacoes
# mascaradas; 026100 stops sem SELECT de tabela; 017000 visao decide pelo papel). O teste
# prova operador mascarado, admin/manager inteiro, anonimo sem leitura, nulo/vazio, limites,
# funcoes, repetido, simultaneo e desfazer/reaplicar o rollback da 017000.
echo "--- telefone_por_papel_visoes.test.sql"
TELEFONE_VOLTA="/tmp/lala_volta_20270110017000.sql"
TELEFONE_025000_VOLTA="/tmp/lala_025000.sql"
TELEFONE_017000_VOLTA="/tmp/lala_017000.sql"
if [ "$EXTERNAL_PG" = 1 ]; then
  TELEFONE_VOLTA="$HERE/../rollbacks/20270110017000_visoes_e_telefone_por_papel.sql"
  TELEFONE_025000_VOLTA="$MIG/20270110025000_observacoes_das_visoes_mascaradas.sql"
  TELEFONE_017000_VOLTA="$MIG/20270110017000_visoes_e_telefone_por_papel.sql"
else
  for par in "TELEFONE_VOLTA:$HERE/../rollbacks/20270110017000_visoes_e_telefone_por_papel.sql" \
             "TELEFONE_025000_VOLTA:$MIG/20270110025000_observacoes_das_visoes_mascaradas.sql" \
             "TELEFONE_017000_VOLTA:$MIG/20270110017000_visoes_e_telefone_por_papel.sql"; do
    nome="${par%%:*}"; arq="${par#*:}"
    docker exec -i "$CONT" sh -c "cat > /tmp/$(basename "$arq")" < "$arq"
  done
  TELEFONE_VOLTA="/tmp/20270110017000_visoes_e_telefone_por_papel.sql"
  TELEFONE_025000_VOLTA="/tmp/20270110025000_observacoes_das_visoes_mascaradas.sql"
  TELEFONE_017000_VOLTA="/tmp/20270110017000_visoes_e_telefone_por_papel.sql"
fi
{
  cat "$HERE/telefone_por_papel_visoes.setup.sql"
  for m in 20270110009000_visoes_de_paradas_e_mensagens 20270110021000_telefone_por_papel_demais_leituras \
           20270110023000_telefones_e_visoes_de_operador 20270110024000_alerta_enviado_sem_telefone_cru \
           20270110025000_observacoes_das_visoes_mascaradas 20270110026100_stops_sem_select_de_tabela \
           20270110017000_visoes_e_telefone_por_papel; do
    cat "$MIG/$m.sql"
  done
  cat "$HERE/telefone_por_papel_visoes.test.sql"
  printf '\\connect :DBNAME\n'
} | run_sql -v DBNAME="${PGDATABASE:-postgres}" \
            -v telefone_volta="$TELEFONE_VOLTA" \
            -v migracao_025000_volta="$TELEFONE_025000_VOLTA" \
            -v migracao_017000_volta="$TELEFONE_017000_VOLTA"

# E407: corrida ate o teto e na Grande SP sai direto; acima do teto ou fora da Grande SP
# fica pendente ate a Coordenacao de Logistica (manager, 2o fator) aprovar. Banco proprio,
# migration aplicada duas vezes (idempotencia), casos por papel/valor/regiao rodando com
# SET ROLE como o PostgREST entrega (service_role para a edge; authenticated para gerencia).
echo "--- teto_de_corrida.test.sql"
{
  cat "$HERE/teto_de_corrida.setup.sql"
  cat "$MIG/20270102140000_teto_de_corrida_e_aprovacao_por_valor.sql" "$MIG/20270102140000_teto_de_corrida_e_aprovacao_por_valor.sql"
  printf '\\connect :DBNAME\n'
} | run_sql -v DBNAME="${PGDATABASE:-postgres}"
RUN_TX=1 run_sql -v RUN_TX=1 -d lalamove_teto_corrida -f - < "$HERE/teto_de_corrida.test.sql"
echo "OK — harness completo"