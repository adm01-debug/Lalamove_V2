-- Inventario do banco oficial do Lalamove V2 (iecgydonctmabiijadsf), so leitura, para
-- inventario/estado/banco.json.
--
-- Uso (credencial viva):   SUPABASE_ACCESS_TOKEN=... node scripts/inventario/gerar-banco.mjs
-- Uso (agente com MCP):     rodar este arquivo num MCP ligado ao projeto oficial, salvar a resposta e
--                           node scripts/inventario/gerar-banco.mjs --entrada <arquivo.json>
--
-- Imprime UMA linha com UM JSON. So SELECT em catalogo e agregado (count/max) em tabela de estado;
-- nada de texto livre que possa carregar segredo ou dado pessoal: de cron.job sai so o nome das
-- funcoes chamadas (nunca o command inteiro, que pode ter URL/cabecalho/chave), de lalamove_orders
-- nao sai nome, telefone nem endereco de cliente, de lalamove_uapi_sessions nao sai token e de
-- drivers nao sai telefone nem documento. Ordem de toda lista e explicita para o diff ser estavel.
--
-- Requer pg_cron (cron.job/cron.job_run_details) e supabase_migrations.schema_migrations, que
-- existem no projeto oficial; num Postgres descartavel sem eles a consulta nao roda.

WITH
-- Linhas: count(*) exato quando a estimativa do planner (reltuples, persiste entre reinicios)
-- fica abaixo de 200 mil; acima disso, a estimativa. Para tabela particionada (relkind 'p') a
-- estimativa e a soma das particoes, senao reltuples = -1 forcaria count(*) em tracking_events
-- inteira. NAO usar pg_stat_user_tables.n_live_tup: zera quando o servidor reinicia.
base AS (
  SELECT c.oid, c.relname AS nome, c.relkind, c.relrowsecurity AS rls,
         c.relforcerowsecurity AS rls_forcado, c.relispartition,
         CASE WHEN c.relkind = 'p'
              THEN coalesce((SELECT sum(ch.reltuples) FROM pg_inherits i
                               JOIN pg_class ch ON ch.oid = i.inhrelid
                              WHERE i.inhparent = c.oid), 0)
              ELSE c.reltuples END AS est,
         pg_total_relation_size(c.oid)::bigint AS bytes
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
   WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p')
),
contadas AS (
  SELECT b.*,
         b.est < 200000 AS linhas_exatas,
         CASE WHEN b.est < 200000
              THEN (xpath('/row/n/text()',
                          query_to_xml(format('SELECT count(*) AS n FROM public.%I', b.nome), false, true, '')))[1]::text::bigint
              ELSE b.est::bigint END AS linhas
    FROM base b
),
tabelas AS (SELECT * FROM contadas WHERE NOT relispartition),
corpos AS (  -- tudo no banco que pode citar uma tabela: funcoes e views do public
  SELECT p.prosrc AS txt FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public' AND p.prokind IN ('f', 'p')
  UNION ALL
  SELECT pg_get_viewdef(c.oid) FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
   WHERE n.nspname = 'public' AND c.relkind IN ('v', 'm')
),
policies AS (
  SELECT tablename AS nome, count(*)::int AS n FROM pg_policies WHERE schemaname = 'public' GROUP BY 1
),
gatilhos AS (
  SELECT t.tgrelid AS oid, count(*)::int AS n FROM pg_trigger t WHERE NOT t.tgisinternal GROUP BY 1
),
-- Particoes de RANGE (tracking_events e companhia): a faixa de cada uma e se alguma cobre agora.
-- Sem particao para o mes, o INSERT cai na DEFAULT (ou falha, se nao houver DEFAULT).
particoes AS (
  SELECT pai.relname AS pai, f.nome, f.linhas,
         pg_get_expr(c.relpartbound, c.oid) = 'DEFAULT' AS padrao,
         CASE WHEN pg_get_expr(c.relpartbound, c.oid) ~ 'FROM \(''\d{4}-\d{2}-\d{2}'
              THEN substring(pg_get_expr(c.relpartbound, c.oid) from 'FROM \(''([^'']+)''\)')::timestamptz END AS de,
         CASE WHEN pg_get_expr(c.relpartbound, c.oid) ~ 'TO \(''\d{4}-\d{2}-\d{2}'
              THEN substring(pg_get_expr(c.relpartbound, c.oid) from 'TO \(''([^'']+)''\)')::timestamptz END AS ate
    FROM contadas f
    JOIN pg_class c ON c.oid = f.oid
    JOIN pg_inherits i ON i.inhrelid = c.oid
    JOIN pg_class pai ON pai.oid = i.inhparent
   WHERE f.relispartition
),
execucoes AS (
  SELECT d.jobid, d.status, d.return_message, d.start_time, d.end_time
    FROM cron.job_run_details d
   WHERE d.start_time > now() - interval '7 days'
),
por_job AS (
  SELECT e.jobid,
         count(*) FILTER (WHERE e.start_time > now() - interval '24 hours')::int AS exec_24h,
         count(*) FILTER (WHERE e.start_time > now() - interval '24 hours' AND e.status = 'failed')::int AS falhas_24h,
         count(*)::int AS exec_7d,
         count(*) FILTER (WHERE e.status = 'failed')::int AS falhas_7d,
         count(*) FILTER (WHERE e.status = 'failed' AND e.return_message LIKE 'job startup timeout%')::int AS startup_timeout_7d,
         max(e.start_time) FILTER (WHERE e.status = 'failed') AS ultima_falha,
         round(max(extract(epoch FROM e.end_time - e.start_time)) FILTER (WHERE e.status = 'succeeded'))::int AS duracao_max_s_7d
    FROM execucoes e GROUP BY e.jobid
),
por_hora AS (
  SELECT date_trunc('hour', e.start_time) AS hora, count(*)::int AS execucoes,
         count(*) FILTER (WHERE e.status = 'failed')::int AS falhas
    FROM execucoes e GROUP BY 1
),
-- Blocos do dominio Lalamove. Tabela ou coluna que nao existe devolve null em vez de derrubar a
-- consulta: o esquema do projeto anda por migration e o inventario tem de sobreviver a isso.
alvos_grupo(chave, tabela, coluna) AS (VALUES
  ('pedidos_por_status', 'public.lalamove_orders', 'status'),
  ('pedidos_por_veiculo', 'public.lalamove_orders', 'vehicle_type'),
  ('motoristas_por_status', 'public.drivers', 'status'),
  ('aprovacoes_por_status', 'public.driver_approval_queue', 'status'),
  ('incidentes_por_status', 'public.driver_incidents', 'status'),
  ('fila_de_jobs_por_status', 'public.job_queue', 'status'),
  ('fila_de_jobs_por_tipo', 'public.job_queue', 'type'),
  ('webhooks_por_status', 'public.webhook_events', 'status')
),
alvos_frescor(chave, tabela, coluna) AS (VALUES
  ('pedido_mais_novo', 'public.lalamove_orders', 'created_at'),
  ('evento_rastreamento_mais_novo', 'public.tracking_events', 'created_at'),
  ('posicao_motorista_mais_nova', 'public.driver_locations', 'created_at'),
  ('webhook_mais_novo', 'public.webhook_events', 'created_at'),
  ('job_mais_novo', 'public.job_queue', 'created_at'),
  ('alerta_mais_novo', 'public.alerts', 'created_at'),
  ('sessao_uapi_mais_nova', 'public.lalamove_uapi_sessions', 'created_at')
),
grupos AS (
  SELECT a.chave,
         CASE WHEN to_regclass(a.tabela) IS NULL
                OR NOT EXISTS (SELECT 1 FROM pg_attribute at
                                WHERE at.attrelid = to_regclass(a.tabela) AND at.attname = a.coluna
                                  AND at.attnum > 0 AND NOT at.attisdropped)
              THEN NULL
              ELSE (SELECT coalesce(jsonb_object_agg(x.v, x.n), '{}'::jsonb)
                      FROM (SELECT coalesce((xpath('/row/v/text()', r))[1]::text, '(nulo)') AS v,
                                   (xpath('/row/n/text()', r))[1]::text::bigint AS n
                              FROM unnest(xpath('/table/row',
                                     query_to_xml(format('SELECT %I::text AS v, count(*) AS n FROM %s GROUP BY 1 ORDER BY 1',
                                                         a.coluna, a.tabela), false, false, ''))) AS r) x)
         END AS valor
    FROM alvos_grupo a
),
frescor AS (
  SELECT a.chave,
         CASE WHEN to_regclass(a.tabela) IS NULL
                OR NOT EXISTS (SELECT 1 FROM pg_attribute at
                                WHERE at.attrelid = to_regclass(a.tabela) AND at.attname = a.coluna
                                  AND at.attnum > 0 AND NOT at.attisdropped)
              THEN NULL
              ELSE (xpath('/row/v/text()',
                     query_to_xml(format('SELECT to_char(max(%I) AT TIME ZONE ''UTC'', ''YYYY-MM-DD"T"HH24:MI:SS"Z"'') AS v FROM %s',
                                         a.coluna, a.tabela), false, true, '')))[1]::text
         END AS valor
    FROM alvos_frescor a
)
SELECT jsonb_build_object(
  'format_version', 1,
  'medido_em', to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),

  'resumo', jsonb_build_object(
    'postgres', current_setting('server_version'),
    'tabelas_public', (SELECT count(*) FROM tabelas),
    'tabelas_sem_rls', (SELECT count(*) FROM tabelas WHERE NOT rls),
    'particoes_public', (SELECT count(*) FROM particoes),
    'policies', (SELECT count(*) FROM pg_policies WHERE schemaname = 'public'),
    'funcoes_public', (SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
                        WHERE n.nspname = 'public' AND p.prokind IN ('f', 'p')),
    'views_public', (SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
                      WHERE n.nspname = 'public' AND c.relkind IN ('v', 'm')),
    'triggers_public', (SELECT coalesce(sum(g.n), 0) FROM gatilhos g JOIN tabelas t ON t.oid = g.oid),
    'cron_jobs', (SELECT count(*) FROM cron.job),
    'cron_ativos', (SELECT count(*) FROM cron.job WHERE active),
    'ledger_registros', (SELECT count(*) FROM supabase_migrations.schema_migrations),
    'ledger_versao_max', (SELECT max(version) FROM supabase_migrations.schema_migrations),
    'max_connections', current_setting('max_connections')::int,
    'tamanho_bytes', pg_database_size(current_database())
  ),

  'tabelas', (
    SELECT coalesce(jsonb_agg(jsonb_build_object(
             'nome', t.nome,
             'rls', t.rls,
             'rls_forcado', t.rls_forcado,
             'particionada', t.relkind = 'p',
             'policies', coalesce(p.n, 0),
             'triggers', coalesce(g.n, 0),
             'linhas', t.linhas,
             'linhas_exatas', t.linhas_exatas,
             'bytes', t.bytes,
             'citada_no_banco', EXISTS (SELECT 1 FROM corpos c WHERE c.txt ~ ('\m' || t.nome || '\M'))
           ) ORDER BY t.nome), '[]'::jsonb)
      FROM tabelas t
      LEFT JOIN policies p ON p.nome = t.nome
      LEFT JOIN gatilhos g ON g.oid = t.oid
  ),

  'particoes', (
    SELECT coalesce(jsonb_object_agg(x.pai, jsonb_build_object(
             'total', x.total,
             'tem_default', x.tem_default,
             'linhas_no_default', x.linhas_no_default,
             'primeira_de', x.primeira_de,
             'ultima_ate', x.ultima_ate,
             'cobre_agora', x.cobre_agora,
             'cobre_proximo_mes', x.cobre_proximo_mes,
             'nomes', x.nomes
           )), '{}'::jsonb)
      FROM (
        SELECT pr.pai,
               count(*)::int AS total,
               bool_or(pr.padrao) AS tem_default,
               coalesce(sum(pr.linhas) FILTER (WHERE pr.padrao), 0) AS linhas_no_default,
               to_char(min(pr.de) AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS primeira_de,
               to_char(max(pr.ate) AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS ultima_ate,
               coalesce(bool_or(pr.de <= now() AND pr.ate > now()), false) AS cobre_agora,
               coalesce(bool_or(pr.de <= now() + interval '1 month' AND pr.ate > now() + interval '1 month'), false) AS cobre_proximo_mes,
               jsonb_agg(pr.nome ORDER BY pr.nome) AS nomes
          FROM particoes pr GROUP BY pr.pai
      ) x
  ),

  'cron', jsonb_build_object(
    'config', (SELECT jsonb_object_agg(name, setting ORDER BY name) FROM pg_settings
                WHERE name IN ('cron.use_background_workers', 'cron.max_running_jobs', 'max_worker_processes')),
    'jobs', (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
               'nome', j.jobname,
               'agenda', j.schedule,
               'ativo', j.active,
               'chama', (SELECT coalesce(jsonb_agg(DISTINCT m[1] ORDER BY m[1]), '[]'::jsonb)
                           FROM regexp_matches(j.command, '((?:public|net|cron|extensions)\.[a-z_0-9]+)\s*\(', 'g') AS m),
               'execucoes_24h', coalesce(pj.exec_24h, 0),
               'falhas_24h', coalesce(pj.falhas_24h, 0),
               'execucoes_7d', coalesce(pj.exec_7d, 0),
               'falhas_7d', coalesce(pj.falhas_7d, 0),
               'startup_timeout_7d', coalesce(pj.startup_timeout_7d, 0),
               'taxa_falha_7d_pct', CASE WHEN coalesce(pj.exec_7d, 0) = 0 THEN 0
                                         ELSE round(100.0 * pj.falhas_7d / pj.exec_7d, 1) END,
               'ultima_falha', to_char(pj.ultima_falha AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
               'duracao_max_s_7d', pj.duracao_max_s_7d
             ) ORDER BY j.jobname), '[]'::jsonb)
        FROM cron.job j LEFT JOIN por_job pj ON pj.jobid = j.jobid
    ),
    -- Hora com mais da metade das execucoes falhando: o cron ficou parado naquela hora.
    'horas_paradas_7d', (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
               'hora', to_char(h.hora AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24":00Z"'),
               'execucoes', h.execucoes, 'falhas', h.falhas) ORDER BY h.hora), '[]'::jsonb)
        FROM por_hora h WHERE h.falhas * 2 > h.execucoes
    ),
    'historico', jsonb_build_object(
      'linhas', (SELECT count(*) FROM cron.job_run_details),
      'mais_de_7_dias', (SELECT count(*) FROM cron.job_run_details WHERE start_time <= now() - interval '7 days'),
      'mais_antigo', (SELECT to_char(min(start_time) AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') FROM cron.job_run_details),
      'bytes', pg_total_relation_size('cron.job_run_details')
    )
  ),

  'lalamove', jsonb_build_object(
    'grupos', (SELECT jsonb_object_agg(g.chave, g.valor) FROM grupos g),
    'frescor', (SELECT jsonb_object_agg(f.chave, f.valor) FROM frescor f)
  ),

  -- Camada geo (Mapbox/Google): configuracao por funcao, orcamento do mes e os
  -- precos de referencia que o geo-gateway usa para estimar custo. Sem isso o
  -- inventario nao mostra quando uma funcao geo ficou desligada ou cara.
  'geo', jsonb_build_object(
    'settings', (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
               'funcao', s.function,
               'provedor', s.provider,
               'fallback', s.fallback_provider,
               'config', s.config) ORDER BY s.function), '[]'::jsonb)
        FROM geo_settings s
    ),
    'orcamento', (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
               'provedor', b.provider,
               'limite_usd_mes', b.monthly_limit_usd,
               'hard_stop', b.hard_stop,
               'alerta_em_pct', b.alert_at_pct,
               'avisado_em', to_char(b.warned_month, 'YYYY-MM-DD'),
               'gasto_usd', g.gasto::numeric(12,4),
               'pct', CASE WHEN b.monthly_limit_usd > 0
                           THEN round(g.gasto / b.monthly_limit_usd * 100, 1)
                           ELSE CASE WHEN g.gasto > 0 THEN 100 ELSE 0 END END,
               'bloqueado', (b.hard_stop AND g.gasto >= b.monthly_limit_usd AND g.gasto > 0))
               ORDER BY b.provider), '[]'::jsonb)
        -- Mesma conta de public.geo_budget_status(), feita aqui: o papel do endpoint
        -- read-only nao tem EXECUTE nela (revogada de PUBLIC em
        -- 20261123190001_revoke_anon_geo_rpcs.sql) e a consulta inteira caia com HTTP 400.
        FROM geo_budget b
        CROSS JOIN LATERAL (SELECT coalesce(sum(u.est_cost_usd), 0) AS gasto
                              FROM geo_usage_month u WHERE u.provider = b.provider) g
    ),
    'precos', (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
               'provedor', p.provider,
               'sku', p.sku,
               'usd_por_1000', p.unit_cost_per_1000,
               'cota_gratis_mes', p.free_quota_month) ORDER BY p.provider, p.sku), '[]'::jsonb)
        FROM geo_price_list p
    ),
    'uso_mes', (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
               'provedor', u.provider,
               'funcao', u.function,
               'sku', u.sku,
               'chamadas', u.count,
               'custo_usd', u.est_cost_usd) ORDER BY u.provider, u.function, u.sku), '[]'::jsonb)
        FROM geo_usage_month u
    )
  )
) AS inventario;
