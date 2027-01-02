# Views


## public.alert_configurations_operator_view (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | não |
| opções | security_invoker=false |
| depende de | public.alert_configurations |
| populada | n/a |
| comentário |  |


```sql
SELECT id,
    alert_type,
    channel,
    is_enabled,
    recipients,
    config,
    created_at,
    updated_at,
    name,
    message_template,
    min_interval_seconds,
    notify_whatsapp,
    whatsapp_numbers,
    notify_email,
    email_addresses,
    notify_slack,
    slack_channels,
    notify_sms,
    sms_numbers,
    notify_n8n_webhook,
    n8n_webhook_url,
    conditions,
    created_by,
    dedup_window_seconds,
    escalation_enabled,
    escalation_after_seconds,
    escalation_email_addresses,
    escalation_whatsapp_numbers,
    escalation_slack_channels,
    fallback_channel,
    fallback_recipients,
    notify_zapp_group,
    zapp_group_jids,
    notify_zapp_message,
    zapp_recipients
   FROM alert_configurations c
  WHERE has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'operator'::app_role) OR has_role(auth.uid(), 'viewer'::app_role);
```

## public.alerts_sent_operator_view (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | não |
| opções | security_invoker=false |
| depende de | public.alerts_sent |
| populada | n/a |
| comentário | Avisos enviados para as telas; destinatario, texto de erro e dados do envio inteiros so para administrador e gerente. Manter security_invoker = false e sem SELECT na tabela. |


```sql
SELECT id,
    alert_id,
    channel,
        CASE
            WHEN recipient IS NULL THEN NULL::text
            WHEN has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) THEN recipient
            ELSE '***RESTRITO***'::text
        END AS recipient,
    status,
    sent_at,
        CASE
            WHEN error_message IS NULL THEN NULL::text
            WHEN has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) THEN error_message
            ELSE mascarar_telefones(error_message)
        END AS error_message,
        CASE
            WHEN metadata IS NULL THEN NULL::jsonb
            WHEN has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) THEN metadata
            ELSE mascarar_telefones_json(metadata)
        END AS metadata,
    created_at,
    delivered_at,
    retry_count
   FROM alerts_sent s
  WHERE has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'operator'::app_role);
```

## public.cache_status (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.cache_refresh_log |
| populada | n/a |
| comentário | Status de cada materialized view de cache (stale/atualizada) |


```sql
SELECT v.view_name,
        CASE
            WHEN lr.refresh_completed_at IS NULL THEN cache_view_count(v.view_name)
            ELSE lr.row_count
        END AS row_count,
    lr.refresh_completed_at AS last_refresh,
    lr.refresh_duration_ms,
    lr.refresh_completed_at IS NULL OR lr.refresh_completed_at < (now() - '01:00:00'::interval) AS is_stale,
        CASE
            WHEN lr.refresh_completed_at IS NULL THEN 'never_refreshed'::text
            WHEN lr.refresh_completed_at < (now() - '01:00:00'::interval) THEN 'stale'::text
            ELSE 'success'::text
        END AS status
   FROM ( VALUES ('driver_stats_cache'::text), ('delivery_metrics_cache'::text), ('hourly_metrics_cache'::text)) v(view_name)
     LEFT JOIN LATERAL ( SELECT c.refresh_completed_at,
            c.refresh_duration_ms,
            c.row_count
           FROM cache_refresh_log c
          WHERE c.view_name = v.view_name AND c.status = 'success'::text
          ORDER BY c.refresh_completed_at DESC
         LIMIT 1) lr ON true;
```

## public.delivery_metrics_cache (materialized)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | n/a |
| opções |  |
| depende de | public.lalamove_orders |
| populada | sim |
| comentário | Cache de metricas diarias de entregas |


```sql
SELECT date(created_at) AS delivery_date,
    count(*) AS total_orders,
    count(*) FILTER (WHERE status = 'COMPLETED'::order_status) AS completed_orders,
    count(*) FILTER (WHERE status = 'CANCELLED'::order_status) AS cancelled_orders,
    count(*) FILTER (WHERE status = ANY (ARRAY['REJECTED'::order_status, 'EXPIRED'::order_status])) AS failed_orders,
    count(*) FILTER (WHERE status = ANY (ARRAY['ON_GOING'::order_status, 'PICKED_UP'::order_status])) AS in_progress_orders,
    COALESCE(avg(delay_minutes), 0::numeric) AS avg_delay_minutes,
    COALESCE(sum(total_cost), 0::numeric) AS total_value,
    COALESCE(avg(total_cost), 0::numeric) AS avg_value,
    COALESCE(max(total_cost), 0::numeric) AS max_value,
    now() AS cached_at
   FROM lalamove_orders lo
  GROUP BY (date(created_at));
```

## public.drivers_safe_view (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | não |
| opções | security_invoker=false |
| depende de | public.drivers |
| populada | n/a |
| comentário | Motoristas para as telas; telefone, observacoes e motivo de blacklist inteiros so para administrador e gerente. Manter security_invoker = false: a visao decide pelo papel, nao abre a tabela. |


```sql
SELECT id,
    name,
    vehicle_type,
    status,
    rating,
    risk_score,
    risk_level,
    total_deliveries,
    completed_deliveries,
    failed_deliveries,
    cancelled_deliveries,
    success_rate,
    failure_rate,
    avg_delay_minutes,
    lalamove_id,
    vehicle_plate,
    photo_url,
    blacklisted,
        CASE
            WHEN blacklist_reason IS NULL THEN NULL::text
            WHEN has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) THEN blacklist_reason
            ELSE mascarar_telefones(blacklist_reason)
        END AS blacklist_reason,
    whitelisted,
        CASE
            WHEN notes IS NULL THEN NULL::text
            WHEN has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) THEN notes
            ELSE mascarar_telefones(notes)
        END AS notes,
    last_active_at,
    last_delivery_at,
    last_evaluated_at,
    first_seen_at,
    external_rating,
    external_success_rate,
    external_total_deliveries,
    risk_reasons,
    created_at,
    updated_at,
        CASE
            WHEN has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) THEN phone
            ELSE '***RESTRITO***'::text
        END AS phone
   FROM drivers d
  WHERE has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'operator'::app_role) OR has_role(auth.uid(), 'viewer'::app_role);
```

## public.evento_fila_motivos (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.evento_inbox, public.evento_inbox_erros, public.evento_publicacao_falha, public.outbox_entregas |
| populada | n/a |
| comentário |  |


```sql
SELECT 'sem_destino'::text AS motivo,
    NULL::text AS destino,
    count(*) AS quantidade,
    min(f.criado_em) AS mais_antiga
   FROM evento_publicacao_falha f
  WHERE f.motivo = 'sem_destino'::text AND f.republicado_em IS NULL
  GROUP BY 'sem_destino'::text
UNION ALL
 SELECT 'entrega_morta'::text AS motivo,
    e.destino,
    count(*) AS quantidade,
    min(e.proxima_tentativa_em) AS mais_antiga
   FROM outbox_entregas e
  WHERE e.status = 'morto'::text
  GROUP BY e.destino
UNION ALL
 SELECT 'entrega_com_erro'::text AS motivo,
    e.destino,
    count(*) AS quantidade,
    min(e.proxima_tentativa_em) AS mais_antiga
   FROM outbox_entregas e
  WHERE e.status = 'erro'::text
  GROUP BY e.destino
UNION ALL
 SELECT 'inbox_com_erro'::text AS motivo,
    NULL::text AS destino,
    count(*) AS quantidade,
    min(x.primeiro_em) AS mais_antiga
   FROM evento_inbox_erros x
  WHERE x.resolvido_em IS NULL
 HAVING count(*) > 0
UNION ALL
 SELECT 'sem_tratador'::text AS motivo,
    NULL::text AS destino,
    count(*) AS quantidade,
    min(i.recebido_em) AS mais_antiga
   FROM evento_inbox i
  WHERE i.processado_em IS NULL AND i.motivo = 'sem_tratador'::text
 HAVING count(*) > 0;
```

## public.evento_fila_saude (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.evento_destinos, public.evento_publicacao_falha, public.outbox, public.outbox_entregas |
| populada | n/a |
| comentário |  |


```sql
SELECT d.nome AS destino,
    d.ativo,
    count(*) FILTER (WHERE e.status = 'pendente'::text) AS pendentes,
    count(*) FILTER (WHERE (e.status = ANY (ARRAY['erro'::text, 'enviando'::text])) AND e.ultimo_erro IS NOT NULL) AS com_erro,
    count(*) FILTER (WHERE e.status = 'morto'::text) AS mortos,
    ( SELECT count(*) AS count
           FROM evento_publicacao_falha f
          WHERE f.motivo = 'sem_destino'::text AND f.republicado_em IS NULL) AS sem_destino,
    COALESCE(round(EXTRACT(epoch FROM now() - min(o.ocorrido_em) FILTER (WHERE e.status = ANY (ARRAY['pendente'::text, 'erro'::text, 'enviando'::text]))) / 60.0, 2), 0::numeric) AS idade_minutos
   FROM evento_destinos d
     LEFT JOIN outbox_entregas e ON e.destino = d.nome
     LEFT JOIN outbox o ON o.evento_id = e.evento_id
  GROUP BY d.nome, d.ativo;
```

## public.evento_inbox_sem_tratador (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.evento_inbox, public.evento_inbox_erros |
| populada | n/a |
| comentário |  |


```sql
SELECT tipo,
    origem,
    count(*) AS quantidade,
    min(recebido_em) AS mais_antigo,
    max(recebido_em) AS mais_recente
   FROM evento_inbox i
  WHERE processado_em IS NULL AND (motivo = 'sem_tratador'::text OR (EXISTS ( SELECT 1
           FROM evento_inbox_erros x
          WHERE x.evento_id = i.evento_id AND x.resolvido_em IS NULL AND x.erro ~~ 'tipo_nao_tratado%'::text)))
  GROUP BY tipo, origem;
```

## public.evento_rota_entrada (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.evento_inbox |
| populada | n/a |
| comentário |  |


```sql
SELECT origem,
    max(recebido_em) AS ultimo_teste_recebido_em,
    count(*) AS testes_recebidos
   FROM evento_inbox i
  WHERE tipo = 'kit.rota.teste'::text
  GROUP BY origem;
```

## public.evento_rota_saude (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.evento_destinos, public.outbox, public.outbox_entregas |
| populada | n/a |
| comentário |  |


```sql
SELECT d.nome AS destino,
    d.ativo,
        CASE
            WHEN NOT d.ativo THEN 'desligado'::text
            WHEN t.status IS NULL THEN 'sem_teste'::text
            WHEN t.status = 'entregue'::text THEN 'ok'::text
            WHEN (t.status = ANY (ARRAY['pendente'::text, 'enviando'::text])) AND t.ultimo_erro IS NULL THEN 'aguardando'::text
            ELSE 'falhando'::text
        END AS situacao,
    t.pedido_em AS ultimo_teste_em,
    t.status AS ultimo_teste_status,
    t.entregue_em AS ultimo_teste_entregue_em,
    t.ultimo_erro AS ultimo_teste_erro,
    r.ultima_entrega_real_em
   FROM evento_destinos d
     LEFT JOIN LATERAL ( SELECT o.ocorrido_em AS pedido_em,
            e.status,
            e.entregue_em,
            e.ultimo_erro
           FROM outbox_entregas e
             JOIN outbox o ON o.evento_id = e.evento_id
          WHERE e.destino = d.nome AND o.tipo = 'kit.rota.teste'::text
          ORDER BY o.ocorrido_em DESC
         LIMIT 1) t ON true
     LEFT JOIN LATERAL ( SELECT max(e.entregue_em) AS ultima_entrega_real_em
           FROM outbox_entregas e
             JOIN outbox o ON o.evento_id = e.evento_id
          WHERE e.destino = d.nome AND e.status = 'entregue'::text AND o.tipo <> 'kit.rota.teste'::text) r ON true;
```

## public.geo_usage_month (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.geo_usage |
| populada | n/a |
| comentário |  |


```sql
SELECT provider,
    function,
    sku,
    sum(count) AS count,
    sum(est_cost_usd) AS est_cost_usd
   FROM geo_usage
  WHERE day >= date_trunc('month'::text, CURRENT_DATE::timestamp with time zone)::date
  GROUP BY provider, function, sku;
```

## public.hourly_metrics_cache (materialized)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | n/a |
| opções |  |
| depende de | public.lalamove_orders |
| populada | sim |
| comentário | Cache de metricas horarias de entregas |


```sql
SELECT date_trunc('hour'::text, created_at) AS hour,
    count(*) AS total_orders,
    count(*) FILTER (WHERE status = 'COMPLETED'::order_status) AS completed_orders,
    COALESCE(avg(total_cost), 0::numeric) AS avg_value,
    COALESCE(sum(total_cost), 0::numeric) AS total_value,
    now() AS cached_at
   FROM lalamove_orders lo
  GROUP BY (date_trunc('hour'::text, created_at));
```

## public.lalamove_stops_operator_view (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | não |
| opções | security_invoker=false |
| depende de | public.lalamove_stops |
| populada | n/a |
| comentário | Paradas do pedido para as telas; telefone inteiro so para administrador e gerente. Manter security_invoker = false, WHERE por papel e lalamove_stops.contact_phone sem SELECT de tabela. |


```sql
SELECT id,
    order_id,
    stop_index,
    stop_id,
    address,
    latitude,
    longitude,
    contact_name,
        CASE
            WHEN contact_phone IS NULL THEN NULL::text
            WHEN has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) THEN contact_phone
            ELSE '***RESTRITO***'::text
        END AS contact_phone,
        CASE
            WHEN has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) THEN remarks
            ELSE mascarar_telefones(remarks)
        END AS remarks,
    arrived_at,
    completed_at,
    created_at,
    pod_status,
    pod_image_url,
    pod_delivered_at,
    place_id,
    address_components,
    geocode_precision,
    geocode_match_confidence
   FROM lalamove_stops s
  WHERE has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'operator'::app_role);
```

## public.notification_messages_operator_view (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | não |
| opções | security_invoker=false |
| depende de | public.notification_messages |
| populada | n/a |
| comentário | Livro de mensagens para as telas; telefone inteiro so para administrador e gerente. Manter security_invoker = false. |


```sql
SELECT id,
    alert_id,
    order_id,
    driver_id,
    stop_id,
    event,
    role,
    direction,
    channel,
    provider,
        CASE
            WHEN recipient_phone IS NULL THEN NULL::text
            WHEN has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) THEN recipient_phone
            ELSE '***RESTRITO***'::text
        END AS recipient_phone,
        CASE
            WHEN has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) THEN client_message_id
            ELSE NULL::text
        END AS client_message_id,
        CASE
            WHEN has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) THEN provider_message_id
            ELSE NULL::text
        END AS provider_message_id,
    template_key,
    template_version,
        CASE
            WHEN has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) THEN body_preview
            ELSE mascarar_telefones(body_preview)
        END AS body_preview,
    status,
        CASE
            WHEN has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) THEN error_code
            ELSE mascarar_telefones(error_code)
        END AS error_code,
    attempt,
    fallback_of,
    cost_cents,
    segments,
    provider_sequence,
    occurred_at,
    sent_at,
    delivered_at,
    read_at,
    failed_at,
    expires_at,
        CASE
            WHEN has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) THEN metadata
            ELSE ( SELECT COALESCE(jsonb_object_agg(e.chave,
                    CASE
                        WHEN e.chave <> 'operator_id'::text AND jsonb_typeof(e.valor) = 'string'::text THEN to_jsonb(mascarar_telefones(e.valor #>> '{}'::text[]))
                        ELSE e.valor
                    END), '{}'::jsonb) AS "coalesce"
               FROM jsonb_each(
                    CASE
                        WHEN jsonb_typeof(m.metadata) = 'object'::text THEN m.metadata
                        ELSE NULL::jsonb
                    END) e(chave, valor)
              WHERE e.chave = ANY (ARRAY['source'::text, 'reason'::text, 'operator_id'::text, 'state'::text, 'instance'::text]))
        END AS metadata,
    created_at,
    updated_at
   FROM notification_messages m
  WHERE has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'operator'::app_role);
```

## public.orders_operator_view (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | não |
| opções | security_invoker=false |
| depende de | public.lalamove_orders |
| populada | n/a |
| comentário | Pedidos para as telas; telefone do cliente, observacao interna e metadata inteiros so para administrador e gerente. Manter security_invoker = false e sem SELECT na tabela. |


```sql
SELECT id,
    lalamove_id,
    status,
    pickup_address,
    delivery_address,
        CASE
            WHEN customer_phone IS NULL THEN NULL::text
            WHEN has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) THEN customer_phone
            ELSE '***RESTRITO***'::text
        END AS customer_phone,
    customer_name,
    vehicle_type,
    total_cost,
    currency,
    scheduled_at,
    estimated_delivery,
    actual_delivery,
    driver_id,
    is_urgent,
    outcome,
    delay_minutes,
    duration_minutes,
    distance_meters,
    tags,
    department,
    cost_center,
    internal_status,
    internal_order_id,
    share_link,
        CASE
            WHEN internal_notes IS NULL THEN NULL::text
            WHEN has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) THEN internal_notes
            ELSE mascarar_telefones(internal_notes)
        END AS internal_notes,
    custom_rating,
    quotation_id,
    pickup_latitude,
    pickup_longitude,
    delivery_latitude,
    delivery_longitude,
        CASE
            WHEN metadata IS NULL THEN NULL::jsonb
            WHEN has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) THEN metadata
            ELSE mascarar_telefones_json(metadata)
        END AS metadata,
    created_at,
    updated_at,
        CASE
            WHEN driver_phone IS NULL THEN NULL::text
            WHEN has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) THEN driver_phone
            ELSE '***RESTRITO***'::text
        END AS driver_phone,
        CASE
            WHEN pickup_contact_phone IS NULL THEN NULL::text
            WHEN has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) THEN pickup_contact_phone
            ELSE '***RESTRITO***'::text
        END AS pickup_contact_phone
   FROM lalamove_orders o
  WHERE has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'operator'::app_role) OR has_role(auth.uid(), 'viewer'::app_role);
```

## public.orders_safe_view (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | não |
| opções | security_invoker=false |
| depende de | public.lalamove_orders |
| populada | n/a |
| comentário | Pedido para as telas sem dado de pessoa inteiro; quem consulta precisa de papel (admin, manager, operator, viewer). Manter security_invoker = false e sem SELECT de tabela. |


```sql
SELECT id,
    lalamove_id,
    status,
    vehicle_type,
    customer_name,
        CASE
            WHEN has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) THEN customer_phone
            ELSE '***RESTRITO***'::text
        END AS customer_phone,
    pickup_address,
    delivery_address,
    total_cost,
    currency,
    scheduled_at,
    estimated_delivery,
    actual_delivery,
    driver_id,
    share_link,
    tags,
    metadata,
    internal_notes,
    internal_order_id,
    internal_status,
    department,
    cost_center,
    quotation_id,
    is_urgent,
    outcome,
    delay_minutes,
    custom_rating,
    distance_meters,
    duration_minutes,
    pickup_latitude,
    pickup_longitude,
    delivery_latitude,
    delivery_longitude,
    created_at,
    updated_at
   FROM lalamove_orders t
  WHERE has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'operator'::app_role) OR has_role(auth.uid(), 'viewer'::app_role);
```

## public.promo_corridas_a_vincular (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | não |
| opções | security_invoker=false |
| depende de | public.promo_corrida_do_loggi |
| populada | n/a |
| comentário | E284: corrida do Loggi que chegou e nao casou com pedido Lalamove. security_invoker=false + WHERE por papel; a tabela base nao tem SELECT para authenticated. |


```sql
SELECT loggi_corrida_id,
    tipo,
    valor_maximo,
    pedida_em,
    criada_por,
    ultimo_erro,
        CASE
            WHEN lalamove_order_id IS NULL THEN 'sem_pedido_lalamove'::text
            ELSE 'vinculada'::text
        END AS situacao
   FROM promo_corrida_do_loggi c
  WHERE lalamove_order_id IS NULL AND (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'operator'::app_role));
```

## public.vw_cadastros_externos (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.ext_contatos, public.ext_empresas, public.ext_fornecedores, public.ext_transportadoras |
| populada | n/a |
| comentário |  |


```sql
SELECT e.id,
    e.nome AS name,
    e.nome_fantasia AS trading_name,
    e.razao_social,
    e.cnpj,
    e.website,
    e.ramo_atividade,
    e.status,
    array_remove(ARRAY[
        CASE
            WHEN e.is_customer THEN 'customer'::text
            ELSE NULL::text
        END,
        CASE
            WHEN e.is_supplier THEN 'supplier'::text
            ELSE NULL::text
        END,
        CASE
            WHEN e.is_carrier THEN 'carrier'::text
            ELSE NULL::text
        END], NULL::text) AS papeis,
    c.nome AS contact_name,
    c.email,
    c.telefone AS phone,
    c.whatsapp,
    c.cargo,
    c.departamento,
    t.cidades_atendidas[1] AS city,
    t.estados_atendidos,
    t.cidades_atendidas,
    t.tipo_transporte,
    t.tipo_frete,
    t.transportadora_validada,
    f.categoria,
    f.tipo_fornecedor,
    f.prazo_entrega_medio,
    f.tem_integracao,
    e.sincronizado_em
   FROM ext_empresas e
     LEFT JOIN LATERAL ( SELECT x.nome,
            x.email,
            x.telefone,
            x.whatsapp,
            x.cargo,
            x.departamento
           FROM ext_contatos x
          WHERE x.empresa_id = e.id
          ORDER BY x.nome
         LIMIT 1) c ON true
     LEFT JOIN ext_transportadoras t ON t.empresa_id = e.id
     LEFT JOIN ext_fornecedores f ON f.empresa_id = e.id
  WHERE e.is_customer OR e.is_supplier OR e.is_carrier;
```

## public.vw_colaboradores (view)

| campo | valor |
|---|---|
| owner | postgres |
| security_invoker | sim |
| opções | security_invoker=true |
| depende de | public.ext_colaboradores |
| populada | n/a |
| comentário | Colaboradores da Promo com cargo e departamento resolvidos. Consumo da aplicacao. |


```sql
SELECT id,
    nome,
    nome_social,
    COALESCE(nome_social, nome) AS nome_exibicao,
    email,
    telefone,
    celular,
    cargo,
    departamento,
    cbo,
    data_admissao,
    data_demissao,
    status,
    foto_url,
    sincronizado_em
   FROM ext_colaboradores c;
```
