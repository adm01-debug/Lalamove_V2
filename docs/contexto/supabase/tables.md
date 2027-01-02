# Tabelas

Um arquivo por tabela em `tables/<schema>/<tabela>.md` (colunas, constraints, índices, RLS/policies, triggers, grants). Métricas de volume em `stats.md`.

| tabela | tipo | RLS | policies | colunas | realtime | comentário |
|---|---|---|---|---|---|---|
| [public.active_tracking](tables/public/active_tracking.md) | table | sim | 4 | 32 | não | Tracking em tempo real dos motoristas: velocidade, heading, ETA, deteccao de parada e desvio de rota. |
| [public.alert_configurations](tables/public/alert_configurations.md) | table | sim | 3 | 35 | não | Configuracoes de alertas por tipo/canal: templates, intervalo minimo, condicoes personalizadas. |
| [public.alert_dedup](tables/public/alert_dedup.md) | table | sim | 1 | 6 | não | Controle de deduplicacao de alertas para evitar envio duplicado no mesmo intervalo. |
| [public.alerts](tables/public/alerts.md) | table | sim | 4 | 15 | não | Alertas do sistema (ROUTE_DEVIATION, DRIVER_STOPPED, LATE_DELIVERY etc) com severidade e status. |
| [public.alerts_sent](tables/public/alerts_sent.md) | table | sim | 3 | 11 | não | Historico de notificacoes enviadas por canal com status, retry e erro. |
| [public.audit_log](tables/public/audit_log.md) | table | sim | 1 | 10 | não | Registro de auditoria de ações |
| [public.auth_logs](tables/public/auth_logs.md) | table | sim | 2 | 9 | sim | Auditoria de autenticacao: IP, user agent e evento de cada acesso. |
| [public.bitrix24_legado_arquivado](tables/public/bitrix24_legado_arquivado.md) | table | sim | 0 | 4 | não | Conteudo das tabelas bitrix24_* no momento do descomissionamento (2026-12). Guarda historica: nada no app le esta tabela. |
| [public.bitrix24_legado_tokens](tables/public/bitrix24_legado_tokens.md) | table | sim | 4 | 7 | não | Tokens OAuth2 do Bitrix24 com refresh. |
| [public.blocked_ips](tables/public/blocked_ips.md) | table | sim | 2 | 11 | sim | IPs bloqueados por rate limit/seguranca com motivo e expiracao. |
| [public.cache_refresh_log](tables/public/cache_refresh_log.md) | table | sim | 1 | 9 | não | Historico de refresh das materialized views de cache (inicio, fim, duracao, erro). |
| [public.contacts](tables/public/contacts.md) | table | sim | 3 | 10 | não | Contatos cadastrados (empresas/parceiros) para integracao externa. |
| [public.contract_version_usage](tables/public/contract_version_usage.md) | table | sim | 1 | 8 | não | Uso de versoes de contrato por periodo. |
| [public.contract_version_usage_monthly](tables/public/contract_version_usage_monthly.md) | table | sim | 1 | 9 | não | Agregado mensal de uso de versoes de contrato. |
| [public.contratos_produzidos](tables/public/contratos_produzidos.md) | table | sim | 0 | 5 | não |  |
| [public.cron_job_logs](tables/public/cron_job_logs.md) | table | sim | 1 | 9 | não | Historico de execucoes dos cron jobs do sistema com duracao e resultado. |
| [public.driver_approval_queue](tables/public/driver_approval_queue.md) | table | sim | 4 | 14 | não | Fila de aprovacao de motoristas com score de risco, prioridade e status. |
| [public.driver_evaluations](tables/public/driver_evaluations.md) | table | sim | 4 | 19 | não | Historico de avaliacoes de risco dos motoristas com fatores detalhados. |
| [public.driver_incidents](tables/public/driver_incidents.md) | table | sim | 4 | 13 | não | Incidentes registrados por motorista (desvio de rota, parada longa, atraso, dano). |
| [public.driver_locations](tables/public/driver_locations.md) | table | sim | 4 | 9 | não | Historico detalhado de posicoes GPS dos motoristas. |
| [public.drivers](tables/public/drivers.md) | table | sim | 5 | 39 | não | Cadastro de motoristas com metricas de performance e score de risco. |
| [public.edge_secrets](tables/public/edge_secrets.md) | table | sim | 0 | 4 | não | Cofre de chaves de servico lido por edges e por RPC SECURITY DEFINER. Sem policy de SELECT: o valor nunca vai ao navegador. |
| [public.email_verifications](tables/public/email_verifications.md) | table | sim | 3 | 7 | não | Tokens de verificacao de email com expiracao. |
| [public.evento_destinos](tables/public/evento_destinos.md) | table | sim | 0 | 8 | não | Destinos do barramento. corrida.status e assinado por loggi e champions: insert into public.evento_destinos (nome, url, tipos, segredo_env, nome_chave, ativo, max_tentativas) values ('loggi', '<url do recebedor do Loggi>', array['corrida.status'], 'PROMO_EVENTOS_HMAC_LOGGI', 'ativa', true, 8) on conflict (nome) do update set url = excluded.url, ativo = true; |
| [public.evento_inbox](tables/public/evento_inbox.md) | table | sim | 0 | 9 | não |  |
| [public.evento_inbox_erros](tables/public/evento_inbox_erros.md) | table | sim | 0 | 7 | não |  |
| [public.evento_publicacao_falha](tables/public/evento_publicacao_falha.md) | table | sim | 0 | 11 | não |  |
| [public.ext_cargos](tables/public/ext_cargos.md) | table | sim | 1 | 6 | não | Espelho de Departamento_Pessoal_V3.cargos. Fonte unica: DP. |
| [public.ext_colaboradores](tables/public/ext_colaboradores.md) | table | sim | 1 | 15 | não | Espelho de Departamento_Pessoal_V3.colaboradores. Fonte unica: DP. Sem cpf, salario ou dados bancarios (LGPD). |
| [public.ext_contatos](tables/public/ext_contatos.md) | table | sim | 1 | 10 | não | Espelho de Singu_V2.contacts. Fonte unica: Singu. |
| [public.ext_departamentos](tables/public/ext_departamentos.md) | table | sim | 1 | 5 | não | Espelho de Departamento_Pessoal_V3.departamentos. Fonte unica: DP. |
| [public.ext_empresas](tables/public/ext_empresas.md) | table | sim | 1 | 13 | não | Espelho de Singu_V2.companies. Fonte unica: Singu. Escrita apenas pela rotina de sincronizacao. |
| [public.ext_fornecedores](tables/public/ext_fornecedores.md) | table | sim | 1 | 7 | não | Espelho de Singu_V2.suppliers. Fonte unica: Singu. |
| [public.ext_transportadoras](tables/public/ext_transportadoras.md) | table | sim | 1 | 8 | não | Espelho de Singu_V2.carriers. Fonte unica: Singu. |
| [public.feature_flags](tables/public/feature_flags.md) | table | sim | 2 | 7 | não | Flags de feature para ativacao/desativacao de funcionalidades. |
| [public.geo_blocks](tables/public/geo_blocks.md) | table | sim | 2 | 10 | não | Bloqueios geograficos por pais (permanente ou temporario). |
| [public.geo_budget](tables/public/geo_budget.md) | table | sim | 2 | 8 | não | Orcamento mensal por provedor; geo_budget_status() informa bloqueio/aviso. |
| [public.geo_cache](tables/public/geo_cache.md) | table | sim | 0 | 6 | não | Cache de respostas de geocode/rota/static por hash de request (TTL por funcao). |
| [public.geo_defaults](tables/public/geo_defaults.md) | table | sim | 2 | 12 | não | Parametros globais de geofence/notificacao (raio, ETA, horario silencioso). |
| [public.geo_price_list](tables/public/geo_price_list.md) | table | sim | 2 | 6 | não | Tabela de precos por provedor e SKU geo (colunas provider, sku, free_quota_month, unit_cost_per_1000). Usada pelo painel de custo de mapas e pelo orcamento geo. |
| [public.geo_settings](tables/public/geo_settings.md) | table | sim | 2 | 6 | não | Provedor de mapas por funcao (google\|mapbox\|off) com fallback. Admin edita em /settings/maps. |
| [public.geo_usage](tables/public/geo_usage.md) | table | sim | 1 | 7 | não | Uso diario de APIs de mapa por provedor/funcao/sku com custo estimado (USD). |
| [public.ip_whitelist](tables/public/ip_whitelist.md) | table | sim | 5 | 8 | não | IPs autorizados com CIDR para acesso privilegiado. |
| [public.job_queue](tables/public/job_queue.md) | table | sim | 3 | 19 | não | Fila assincrona (webhook, notificacao, POD, sync). Recriada no baseline 2026-11 por drift: estava no ledger mas ausente na producao. |
| [public.job_queue_processing_log](tables/public/job_queue_processing_log.md) | table | sim | 1 | 8 | não | Historico das rodadas do processador de fila (processados, sucesso, falha, duracao). |
| [public.lalamove_cotacao_ref](tables/public/lalamove_cotacao_ref.md) | table | sim | 1 | 7 | não | Dados da cotacao que a Lalamove nao devolve e que o pedido precisa (telefones E.164 e referencia do pedido no Promo Gifts). Gravada pelo F01 do n8n pela RPC lalamove_api_gravar_cotacao_ref. |
| [public.lalamove_order_replacements](tables/public/lalamove_order_replacements.md) | table | sim | 1 | 7 | sim | Registro de pedidos de reposicao/reescolha na Lalamove. |
| [public.lalamove_orders](tables/public/lalamove_orders.md) | table | sim | 5 | 74 | não | Pedidos Lalamove com campos customizados e status em tempo real. |
| [public.lalamove_priority_fee_history](tables/public/lalamove_priority_fee_history.md) | table | sim | 2 | 9 | não | Historico de taxas de prioridade aplicadas aos pedidos Lalamove. |
| [public.lalamove_quotations](tables/public/lalamove_quotations.md) | table | sim | 1 | 16 | não | Item 557 (AI-2.2): cotacao persistida com validade e stops. Nasce ao chamar a acao `quotation` e vence em `expires_at` (5 min na Lalamove). |
| [public.lalamove_rate_limits](tables/public/lalamove_rate_limits.md) | table | sim | 2 | 12 | não | Controle de rate limit das chamadas a API Lalamove. |
| [public.lalamove_status_history](tables/public/lalamove_status_history.md) | table | sim | 4 | 9 | não | Historico de mudancas de status de cada pedido Lalamove. |
| [public.lalamove_stop_proofs](tables/public/lalamove_stop_proofs.md) | table | sim | 4 | 14 | sim | Comprovantes (foto/assinatura) das paradas dos pedidos Lalamove. |
| [public.lalamove_stops](tables/public/lalamove_stops.md) | table | sim | 4 | 20 | não | Paradas/stops dos pedidos Lalamove com endereco e horarios. |
| [public.lalamove_uapi_sessions](tables/public/lalamove_uapi_sessions.md) | table | sim | 0 | 15 | não | Sessoes da Unified API da Lalamove (token e expiracao). |
| [public.lalamove_uapi_snapshot](tables/public/lalamove_uapi_snapshot.md) | table | sim | 2 | 7 | não | Ultimo estado conhecido das respostas UAPI capturadas por navegador; fallback da edge lalamove-uapi quando o gateway assinado recusa a chamada direta (ret 10010). |
| [public.lalamove_uapi_statement_item](tables/public/lalamove_uapi_statement_item.md) | table | sim | 0 | 6 | não | Lançamentos do extrato UAPI deduplicados por conteúdo (item_key). Base da paginação por chave montada na edge. |
| [public.lalamove_uapi_write_queue](tables/public/lalamove_uapi_write_queue.md) | table | sim | 1 | 11 | não | B-EDGE-04: pedidos de escrita da UAPI que o gateway recusa ao servidor. Drenados por scripts/uapi-collector dentro da pagina autenticada. |
| [public.lalamove_webhook_config](tables/public/lalamove_webhook_config.md) | table | sim | 1 | 9 | não | URL de webhook registrada na Lalamove por ambiente (GET /v3/webhook retorna 405, mantemos o registro). |
| [public.login_attempts](tables/public/login_attempts.md) | table | sim | 3 | 11 | não | Tentativas de login com IP e resultado para lockout de conta. |
| [public.map_settings_overrides](tables/public/map_settings_overrides.md) | table | sim | 1 | 8 | não | Overrides de configuracao de mapa por usuario/contexto. |
| [public.mcp_diagnostics_grants](tables/public/mcp_diagnostics_grants.md) | table | sim | 1 | 7 | não | Grants de acesso a diagnosticos via MCP (query_telemetry). |
| [public.message_templates](tables/public/message_templates.md) | table | sim | 3 | 13 | não | Textos aprovados por evento x canal (etapas 76/77). O SMS tem linha propria por causa do limite de 160 caracteres. |
| [public.messaging_settings](tables/public/messaging_settings.md) | table | sim | 3 | 10 | não | Configuracao unica da mensageria (etapa 75). shadow_mode=true decide tudo e nao envia nada. |
| [public.messaging_usage](tables/public/messaging_usage.md) | table | sim | 2 | 7 | não | Consumo diario de mensageria por canal e provedor (etapa 81). Alimenta o teto mensal (Z5). |
| [public.mfa_sessions](tables/public/mfa_sessions.md) | table | sim | 5 | 10 | sim | Sessoes MFA (TOTP) registradas por usuario. |
| [public.new_device_alerts](tables/public/new_device_alerts.md) | table | sim | 4 | 8 | sim | Alertas de novo dispositivo detectado no login. |
| [public.notification_messages](tables/public/notification_messages.md) | table | sim | 2 | 32 | sim | Etapa 73: ledger de mensagens (outbound e inbound) ao motorista e aos contatos. Substitui alerts_sent como fonte de timeline; alerts_sent continua sendo escrito ate a etapa 138 migrar a tela. |
| [public.notification_optouts](tables/public/notification_optouts.md) | table | sim | 4 | 4 | não | Telefones que pediram para nao receber avisos geo (etapa 60). send-notification consulta antes de enviar. |
| [public.notification_routes](tables/public/notification_routes.md) | table | sim | 3 | 9 | não | Rota evento x papel (etapa 78): canais em ordem, espera antes do fallback e se exige resposta. |
| [public.order_geo_events](tables/public/order_geo_events.md) | table | sim | 1 | 14 | não | Eventos geograficos por pedido (aproximando/chegou coleta e entrega, atraso) - 1 por (pedido, evento, parada). |
| [public.outbox](tables/public/outbox.md) | table | sim | 0 | 8 | não |  |
| [public.outbox_entregas](tables/public/outbox_entregas.md) | table | sim | 0 | 8 | não |  |
| [public.password_reset_requests](tables/public/password_reset_requests.md) | table | sim | 3 | 11 | não | Requisicoes de reset de senha com aprovacao de admin. |
| [public.password_reset_tokens](tables/public/password_reset_tokens.md) | table | sim | 3 | 7 | não | Tokens de reset de senha com expiracao. |
| [public.pedido_telefones_digitados](tables/public/pedido_telefones_digitados.md) | table | sim | 1 | 9 | não | Todo telefone digitado em pedido ou parada, na ordem em que foi informado. So acrescenta: ver 20270110009500. |
| [public.permissions](tables/public/permissions.md) | table | sim | 4 | 6 | não | Permissoes granulares do sistema por modulo e acao. |
| [public.promo_corrida_do_loggi](tables/public/promo_corrida_do_loggi.md) | table | sim | 0 | 13 | não | E284: uma linha por corrida pedida pelo Loggi. lalamove_order_id UNIQUE = o mesmo pedido nao atende duas corridas. |
| [public.query_telemetry](tables/public/query_telemetry.md) | table | sim | 3 | 13 | não | Telemetria de consultas (logica/duracao/erro) para auditoria. |
| [public.rate_limit_logs](tables/public/rate_limit_logs.md) | table | sim | 1 | 11 | não | Log de requisicoes por endpoint para monitoramento de rate limiting. |
| [public.region_cache](tables/public/region_cache.md) | table | sim | 2 | 4 | não | Cache por regiao para performance de consultas. |
| [public.registros_arquivados](tables/public/registros_arquivados.md) | table | sim | 1 | 6 | não | E167: copia integral do que as telas tiraram de uso. So cresce: nao apague. |
| [public.report_presets](tables/public/report_presets.md) | table | sim | 1 | 6 | sim | Presets de relatorios salvos pelos usuarios. |
| [public.risk_rules](tables/public/risk_rules.md) | table | sim | 5 | 8 | não | Regras configuráveis para cálculo de risk score. Campos aceitos pelo avaliador (evaluate-driver/index.ts, evaluateCondition): total_deliveries, completed_deliveries, failed_deliveries, cancelled_deliveries, rating, risk_score, failure_rate, success_rate, completion_rate, avg_delay_minutes, incident_count, days_since_registration, external_rating, external_total_deliveries, external_success_rate. |
| [public.role_permissions](tables/public/role_permissions.md) | table | sim | 4 | 4 | não | Associacao entre roles e permissoes (RBAC). |
| [public.runtime_error_logs](tables/public/runtime_error_logs.md) | table | sim | 4 | 21 | não | Logs de erros em runtime capturados pelo monitoramento. |
| [public.security_test_logs](tables/public/security_test_logs.md) | table | sim | 1 | 8 | não | Registro de testes de seguranca executados. |
| [public.tracking_events](tables/public/tracking_events.md) | partitioned | sim | 1 | 10 | não | Eventos de tracking particionados por mes (particionamento). |
| [public.tracking_events_default](tables/public/tracking_events_default.md) | table (partição) | sim | 1 | 10 | não | Particao padrao da tabela tracking_events. |
| [public.tracking_events_y2026m06](tables/public/tracking_events_y2026m06.md) | table (partição) | sim | 1 | 10 | não |  |
| [public.tracking_events_y2026m07](tables/public/tracking_events_y2026m07.md) | table (partição) | sim | 1 | 10 | não |  |
| [public.tracking_events_y2026m08](tables/public/tracking_events_y2026m08.md) | table (partição) | sim | 1 | 10 | não |  |
| [public.tracking_events_y2026m09](tables/public/tracking_events_y2026m09.md) | table (partição) | sim | 1 | 10 | não |  |
| [public.tracking_events_y2026m10](tables/public/tracking_events_y2026m10.md) | table (partição) | sim | 1 | 10 | não |  |
| [public.tracking_events_y2026m11](tables/public/tracking_events_y2026m11.md) | table (partição) | sim | 1 | 10 | não |  |
| [public.tracking_events_y2026m12](tables/public/tracking_events_y2026m12.md) | table (partição) | sim | 1 | 10 | não |  |
| [public.tracking_events_y2027m01](tables/public/tracking_events_y2027m01.md) | table (partição) | sim | 1 | 10 | não |  |
| [public.tracking_events_y2027m02](tables/public/tracking_events_y2027m02.md) | table (partição) | sim | 1 | 10 | não |  |
| [public.tracking_events_y2027m03](tables/public/tracking_events_y2027m03.md) | table (partição) | sim | 1 | 10 | não |  |
| [public.ui_navigation_events](tables/public/ui_navigation_events.md) | table | sim | 1 | 13 | não | Eventos de navegacao do app (etapas 166/167). Escrita: RPC registrar_eventos_navegacao. Leitura: admin. |
| [public.user_devices](tables/public/user_devices.md) | table | sim | 5 | 14 | não | Dispositivos registrados dos usuarios para deteccao de novo login. |
| [public.user_passkeys](tables/public/user_passkeys.md) | table | sim | 4 | 11 | não | Chaves WebAuthn/passkeys registradas por usuario. |
| [public.user_preferences](tables/public/user_preferences.md) | table | sim | 1 | 4 | não | Preferencias de UI por usuario (tema, idioma, densidade, acessibilidade). Espelho do localStorage. |
| [public.user_roles](tables/public/user_roles.md) | table | sim | 4 | 10 | não | Roles atribuidas a cada usuario (RBAC). |
| [public.web_vitals](tables/public/web_vitals.md) | table | sim | 1 | 10 | não | Web Vitals enviados pelo navegador em producao (edge web-vitals). Leitura: manager/admin. |
| [public.webauthn_challenges](tables/public/webauthn_challenges.md) | table | sim | 5 | 7 | não | Challenges WebAuthn para fluxo de autenticacao sem senha. |
| [public.webhook_events](tables/public/webhook_events.md) | table | sim | 3 | 9 | não | Log completo de todos webhooks recebidos do Lalamove. |
