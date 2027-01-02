# 11 · GLOSSÁRIO, DADOS DE REFERÊNCIA E LACUNAS

> Gerado automaticamente por AI Context Sync v1.3.2 · commit `0ef00f016c` · branch `main` · 2027-01-02 10:23 UTC
> Não edite à mão — regras humanas vão em `manual/`.

## Glossário do domínio (entidades do sistema)

| Termo | Significado / valores | Tamanho | Origem |
|---|---|---|---|
| `acesso_auditoria` | _(sem COMMENT ON TABLE — significado não documentado)_ | 11 colunas | migration |
| `acesso_delegacao` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `acesso_papeis` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `acesso_usuario` | _(sem COMMENT ON TABLE — significado não documentado)_ | 14 colunas | migration |
| `active_tracking` | Tracking em tempo real dos motoristas: velocidade, heading, ETA, deteccao de parada e desvio de rota. | 15 colunas | migration |
| `alert_configurations` | Configuracoes de alertas por tipo/canal: templates, intervalo minimo, condicoes personalizadas. | 5 colunas | migration |
| `alert_dedup` | Controle de deduplicacao de alertas para evitar envio duplicado no mesmo intervalo. | 6 colunas | migration |
| `alerts` | Alertas do sistema (ROUTE_DEVIATION, DRIVER_STOPPED, LATE_DELIVERY etc) com severidade e status. | 12 colunas | migration |
| `alerts_sent` | Historico de notificacoes enviadas por canal com status, retry e erro. | 2 colunas | migration |
| `audit_log` | Registro de auditoria de ações | 10 colunas | migration |
| `auth.users` | _(sem COMMENT ON TABLE — significado não documentado)_ | 2 colunas | migration |
| `auth_logs` | Auditoria de autenticacao: IP, user agent e evento de cada acesso. | 9 colunas | migration |
| `bitrix24_legado_arquivado` | Conteudo das tabelas bitrix24_* no momento do descomissionamento (2026-12). Guarda historica: nada no app le esta tabela. | 4 colunas | migration |
| `blocked_ips` | IPs bloqueados por rate limit/seguranca com motivo e expiracao. | 11 colunas | migration |
| `cache_refresh_log` | Historico de refresh das materialized views de cache (inicio, fim, duracao, erro). | 9 colunas | migration |
| `casos` | _(sem COMMENT ON TABLE — significado não documentado)_ | 3 colunas | migration |
| `chave_mestra_alvo` | Declaração deste sistema (E039): qual tabela local é qual entidade do ecossistema. Só esta tabela muda de repo para repo. | 3 colunas | migration |
| `chave_mestra_registro` | Catálogo das chaves do dono (E039). Uma linha por entidade do ecossistema: qual coluna leva a chave, de que tipo e de qual sistema-dono. | 6 colunas | migration |
| `contacts` | Contatos cadastrados (empresas/parceiros) para integracao externa. | 5 colunas | migration |
| `contract_version_usage` | Uso de versoes de contrato por periodo. | 8 colunas | migration |
| `contract_version_usage_monthly` | Agregado mensal de uso de versoes de contrato. | 9 colunas | migration |
| `contratos_produzidos` | _(sem COMMENT ON TABLE — significado não documentado)_ | 5 colunas | migration |
| `cron.job` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `cron_job_logs` | Historico de execucoes dos cron jobs do sistema com duracao e resultado. | 9 colunas | migration |
| `driver_approval_queue` | Fila de aprovacao de motoristas com score de risco, prioridade e status. | 8 colunas | migration |
| `driver_evaluations` | Historico de avaliacoes de risco dos motoristas com fatores detalhados. | 19 colunas | migration |
| `driver_incidents` | Incidentes registrados por motorista (desvio de rota, parada longa, atraso, dano). | 5 colunas | migration |
| `driver_locations` | Historico detalhado de posicoes GPS dos motoristas. | 9 colunas | migration |
| `drivers` | Cadastro de motoristas com metricas de performance e score de risco. | 3 colunas | migration |
| `edge_secrets` | Cofre de chaves de servico lido por edges e por RPC SECURITY DEFINER. Sem policy de SELECT: o valor nunca vai ao navegador. | 4 colunas | migration |
| `email_verifications` | Tokens de verificacao de email com expiracao. | 7 colunas | migration |
| `evento_destinos` | Destinos do barramento. corrida.status e assinado por loggi e champions:  | 8 colunas | migration |
| `evento_inbox` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `evento_inbox_erros` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | migration |
| `evento_publicacao_falha` | _(sem COMMENT ON TABLE — significado não documentado)_ | 5 colunas | migration |
| `ext_cargos` | Espelho de Departamento_Pessoal_V3.cargos. Fonte unica: DP. | 6 colunas | migration |
| `ext_colaboradores` | Espelho de Departamento_Pessoal_V3.colaboradores. Fonte unica: DP. Sem cpf, salario ou dados bancarios (LGPD). | 15 colunas | migration |
| `ext_contatos` | Espelho de Singu_V2.contacts. Fonte unica: Singu. | 10 colunas | migration |
| `ext_departamentos` | Espelho de Departamento_Pessoal_V3.departamentos. Fonte unica: DP. | 5 colunas | migration |
| `ext_empresas` | Espelho de Singu_V2.companies. Fonte unica: Singu. Escrita apenas pela rotina de sincronizacao. | 13 colunas | migration |
| `ext_fornecedores` | Espelho de Singu_V2.suppliers. Fonte unica: Singu. | 7 colunas | migration |
| `ext_transportadoras` | Espelho de Singu_V2.carriers. Fonte unica: Singu. | 8 colunas | migration |
| `feature_flags` | Flags de feature para ativacao/desativacao de funcionalidades. | 7 colunas | migration |
| `fixture_route_curitiba` | _(sem COMMENT ON TABLE — significado não documentado)_ | 1 colunas | migration |
| `geo_blocks` | Bloqueios geograficos por pais (permanente ou temporario). | 10 colunas | migration |
| `geo_budget` | Orcamento mensal por provedor; geo_budget_status() informa bloqueio/aviso. | 8 colunas | migration |
| `geo_cache` | Cache de respostas de geocode/rota/static por hash de request (TTL por funcao). | 6 colunas | migration |
| `geo_defaults` | Parametros globais de geofence/notificacao (raio, ETA, horario silencioso). | 6 colunas | migration |
| `geo_price_list` | Tabela de precos por provedor e SKU geo (colunas provider, sku, free_quota_month, unit_cost_per_1000). Usada pelo painel de custo de mapas e pelo orcamento geo. | 6 colunas | migration |
| `geo_settings` | Provedor de mapas por funcao (google\|mapbox\|off) com fallback. Admin edita em /settings/maps. | 6 colunas | migration |
| `geo_usage` | Uso diario de APIs de mapa por provedor/funcao/sku com custo estimado (USD). | 7 colunas | migration |
| `http_post_log` | _(sem COMMENT ON TABLE — significado não documentado)_ | 5 colunas | migration |
| `ip_whitelist` | IPs autorizados com CIDR para acesso privilegiado. | 3 colunas | migration |
| `job_queue` | Fila assincrona (webhook, notificacao, POD, sync). Recriada no baseline 2026-11 por drift: estava no ledger mas ausente na producao. | 11 colunas | migration |
| `job_queue_processing_log` | Historico das rodadas do processador de fila (processados, sucesso, falha, duracao). | 8 colunas | migration |
| `lalamove_cotacao_ref` | Dados da cotacao que a Lalamove nao devolve e que o pedido precisa (telefones E.164 e referencia do pedido no Promo Gifts). Gravada pelo F01 do n8n pela RPC lalamove_api_gravar_cotacao_ref. | 7 colunas | migration |
| `lalamove_order_replacements` | Registro de pedidos de reposicao/reescolha na Lalamove. | 2 colunas | migration |
| `lalamove_orders` | Pedidos Lalamove com campos customizados e status em tempo real. | 5 colunas | migration |
| `lalamove_priority_fee_history` | Historico de taxas de prioridade aplicadas aos pedidos Lalamove. | 9 colunas | migration |
| `lalamove_quotations` | Item 557 (AI-2.2): cotacao persistida com validade e stops. Nasce ao chamar a acao `quotation` e vence em `expires_at` (5 min na Lalamove). | 16 colunas | migration |
| `lalamove_rate_limits` | Controle de rate limit das chamadas a API Lalamove. | 12 colunas | migration |
| `lalamove_status_history` | Historico de mudancas de status de cada pedido Lalamove. | 6 colunas | migration |
| `lalamove_stop_proofs` | Comprovantes (foto/assinatura) das paradas dos pedidos Lalamove. | 14 colunas | migration |
| `lalamove_stops` | Paradas/stops dos pedidos Lalamove com endereco e horarios. | 6 colunas | migration |
| `lalamove_uapi_sessions` | Sessoes da Unified API da Lalamove (token e expiracao). | 15 colunas | migration |
| `lalamove_uapi_snapshot` | Ultimo estado conhecido das respostas UAPI capturadas por navegador; fallback da edge lalamove-uapi quando o gateway assinado recusa a chamada direta (ret 10010). | 3 colunas | migration |
| `lalamove_uapi_statement_item` | Lançamentos do extrato UAPI deduplicados por conteúdo (item_key). Base da paginação por chave montada na edge. | 6 colunas | migration |
| `lalamove_uapi_write_queue` | B-EDGE-04: pedidos de escrita da UAPI que o gateway recusa ao servidor. Drenados por scripts/uapi-collector dentro da pagina autenticada. | 11 colunas | migration |
| `lalamove_webhook_config` | URL de webhook registrada na Lalamove por ambiente (GET /v3/webhook retorna 405, mantemos o registro). | 9 colunas | migration |
| `login_attempts` | Tentativas de login com IP e resultado para lockout de conta. | 4 colunas | migration |
| `map_settings_overrides` | Overrides de configuracao de mapa por usuario/contexto. | 8 colunas | migration |
| `mcp_diagnostics_grants` | Grants de acesso a diagnosticos via MCP (query_telemetry). | 7 colunas | migration |
| `message_templates` | Textos aprovados por evento x canal (etapas 76/77). O SMS tem linha propria por causa do limite de 160 caracteres. | 13 colunas | migration |
| `messaging_settings` | Configuracao unica da mensageria (etapa 75). shadow_mode=true decide tudo e nao envia nada. | 2 colunas | migration |
| `messaging_usage` | Consumo diario de mensageria por canal e provedor (etapa 81). Alimenta o teto mensal (Z5). | 7 colunas | migration |
| `mfa_sessions` | Sessoes MFA (TOTP) registradas por usuario. | 3 colunas | migration |
| `net.http_chamadas` | _(sem COMMENT ON TABLE — significado não documentado)_ | 6 colunas | migration |
| `new_device_alerts` | Alertas de novo dispositivo detectado no login. | 3 colunas | migration |
| `notification_messages` | Etapa 73: ledger de mensagens (outbound e inbound) ao motorista e aos contatos. Substitui alerts_sent como fonte de timeline; alerts_sent continua sendo escrito ate a etapa 138 migrar a tela. | 32 colunas | migration |
| `notification_optouts` | Telefones que pediram para nao receber avisos geo (etapa 60). send-notification consulta antes de enviar. | 2 colunas | migration |
| `notification_routes` | Rota evento x papel (etapa 78): canais em ordem, espera antes do fallback e se exige resposta. | 9 colunas | migration |
| `order_geo_events` | Eventos geograficos por pedido (aproximando/chegou coleta e entrega, atraso) — 1 por (pedido, evento, parada). | 14 colunas | migration |
| `outbox` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `outbox_entregas` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `password_reset_requests` | Requisicoes de reset de senha com aprovacao de admin. | 11 colunas | migration |
| `password_reset_tokens` | Tokens de reset de senha com expiracao. | 7 colunas | migration |
| `pedido_telefones_digitados` | Todo telefone digitado em pedido ou parada, na ordem em que foi informado. So acrescenta: ver 20270110009500. | 9 colunas | migration |
| `permissions` | Permissoes granulares do sistema por modulo e acao. | 5 colunas | migration |
| `query_telemetry` | Telemetria de consultas (logica/duracao/erro) para auditoria. | 13 colunas | migration |
| `rate_limit_logs` | Log de requisicoes por endpoint para monitoramento de rate limiting. | 11 colunas | migration |
| `region_cache` | Cache por regiao para performance de consultas. | 4 colunas | migration |
| `registros_arquivados` | E167: copia integral do que as telas tiraram de uso. So cresce: nao apague. | 6 colunas | migration |
| `regras_tarefa` | _(sem COMMENT ON TABLE — significado não documentado)_ | 27 colunas | migration |
| `report_presets` | Presets de relatorios salvos pelos usuarios. | 6 colunas | migration |
| `risk_rules` | Regras configuráveis para cálculo de risk score. Campos aceitos pelo avaliador  | 8 colunas | migration |
| `role_permissions` | Associacao entre roles e permissoes (RBAC). | 3 colunas | migration |
| `runtime_error_logs` | Logs de erros em runtime capturados pelo monitoramento. | 21 colunas | migration |
| `saved_filters` | Filtros salvos por usuários para diferentes entidades | 8 colunas | migration |
| `security_test_logs` | Registro de testes de seguranca executados. | 8 colunas | migration |
| `system_logs` | Logs estruturados do sistema | 7 colunas | migration |
| `tarefa_anexos` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `tarefa_carteira` | _(sem COMMENT ON TABLE — significado não documentado)_ | 5 colunas | migration |
| `tarefa_checklist` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `tarefa_colunas` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | migration |
| `tarefa_comentarios` | _(sem COMMENT ON TABLE — significado não documentado)_ | 8 colunas | migration |
| `tarefa_config` | _(sem COMMENT ON TABLE — significado não documentado)_ | 4 colunas | migration |
| `tarefa_eventos` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | migration |
| `tarefa_feriados` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `tarefa_ferias` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | migration |
| `tarefa_inbox` | _(sem COMMENT ON TABLE — significado não documentado)_ | 7 colunas | migration |
| `tarefa_modelos_aviso` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `tarefa_motivos_cancelamento` | _(sem COMMENT ON TABLE — significado não documentado)_ | 6 colunas | migration |
| `tarefa_papeis_vagos` | _(sem COMMENT ON TABLE — significado não documentado)_ | 6 colunas | migration |
| `tarefa_quadros` | _(sem COMMENT ON TABLE — significado não documentado)_ | 14 colunas | migration |
| `tarefa_robo_execucoes` | _(sem COMMENT ON TABLE — significado não documentado)_ | 15 colunas | migration |
| `tarefa_robo_passos` | _(sem COMMENT ON TABLE — significado não documentado)_ | 9 colunas | migration |
| `tarefa_robo_versoes` | _(sem COMMENT ON TABLE — significado não documentado)_ | 4 colunas | migration |
| `tarefa_robos` | _(sem COMMENT ON TABLE — significado não documentado)_ | 16 colunas | migration |
| `tarefa_rodizio_posicao` | _(sem COMMENT ON TABLE — significado não documentado)_ | 3 colunas | migration |
| `tarefa_times_dp` | _(sem COMMENT ON TABLE — significado não documentado)_ | 3 colunas | migration |
| `tarefas` | _(sem COMMENT ON TABLE — significado não documentado)_ | 50 colunas | migration |
| `tracking_events` | Eventos de tracking particionados por mes (particionamento). | 10 colunas | migration |
| `ui_navigation_events` | Eventos de navegacao do app (etapas 166/167). Escrita: RPC registrar_eventos_navegacao. Leitura: admin. | 13 colunas | migration |
| `user_devices` | Dispositivos registrados dos usuarios para deteccao de novo login. | 3 colunas | migration |
| `user_passkeys` | Chaves WebAuthn/passkeys registradas por usuario. | 11 colunas | migration |
| `user_preferences` | Preferencias de UI por usuario (tema, idioma, densidade, acessibilidade). Espelho do localStorage. | 4 colunas | migration |
| `user_roles` | Roles atribuidas a cada usuario (RBAC). | 4 colunas | migration |
| `vault.decrypted_secrets` | _(sem COMMENT ON TABLE — significado não documentado)_ | 2 colunas | migration |
| `vault.secrets` | _(sem COMMENT ON TABLE — significado não documentado)_ | 6 colunas | migration |
| `web_vitals` | Web Vitals enviados pelo navegador em producao (edge web-vitals). Leitura: manager/admin. | 10 colunas | migration |
| `webauthn_challenges` | Challenges WebAuthn para fluxo de autenticacao sem senha. | 7 colunas | migration |
| `webhook_events` | Log completo de todos webhooks recebidos do Lalamove. | 1 colunas | migration |
| `order_status` (enum) | PENDING, ASSIGNING_DRIVER, ON_GOING, PICKED_UP, COMPLETED, CANCELLED, REJECTED, EXPIRED |  | banco |
| `vehicle_type` (enum) | MOTORCYCLE, CAR, VAN, TRUCK |  | banco |
| `driver_status` (enum) | APPROVED, PENDING_APPROVAL, BLOCKED, WHITELIST, BLACKLIST |  | banco |
| `incident_type` (enum) | ROUTE_DEVIATION, LONG_STOP, LATE_DELIVERY, CUSTOMER_COMPLAINT, DAMAGE, OTHER |  | banco |
| `incident_severity` (enum) | LOW, MEDIUM, HIGH, CRITICAL |  | banco |
| `alert_type` (enum) | DRIVER_BLOCKED, ROUTE_DEVIATION, DRIVER_STOPPED, LATE_DELIVERY, APPROVAL_REQUIRED, ORDER_CANCELLED, DRIVER_APPROACHING_PICKUP, DRIVER_ARRIVED_PICKUP, DRIVER_APPROACHING_DELIVERY, DRIVER_ARRIVED_DELIVERY, ETA_DELAY, SUPPLIER_DELAY_NOTICE, MISSING_POD, GEO_BUDGET_WARNING |  | banco |
| `alert_severity` (enum) | INFO, WARNING, CRITICAL |  | banco |
| `approval_status` (enum) | PENDING, APPROVED, REJECTED |  | banco |
| `delivery_outcome` (enum) | SUCCESS, FAILED, DAMAGED, STOLEN, LATE, WRONG_ADDRESS, CUSTOMER_UNAVAILABLE |  | banco |
| `approval_priority` (enum) | LOW, MEDIUM, HIGH, URGENT, CRITICAL |  | banco |
| `app_role` (enum) | admin, manager, operator, viewer |  | banco |
| `BadgeVariant` (TS) | default \| secondary \| destructive \| outline \| success \| warning \| info \| muted \| gradient \| gradient-success \| gradient-warning \| gradient-destructive \| glow \| glow-success \| glow-destructive \| live \| pending \| inactive |  | `src/components/dashboard/ordersTable/config.ts` |
| `TipoDeEsqueleto` (TS) | painel \| lista \| formulario \| mapa |  | `src/components/layout/route-skeleton-tipos.ts` |
| `HeatmapMetric` (TS) | volume \| cost \| delay |  | `src/components/map/heatmapTipos.ts` |
| `HeatmapSeries` (TS) | coletas \| entregas |  | `src/components/map/heatmapTipos.ts` |
| `RasterProvider` (TS) | osm \| esri-sat |  | `src/components/map/mapLayers.ts` |
| `MarkerDensity` (TS) | comfortable \| compact |  | `src/components/map/markerFactories.ts` |
| `StatusFilter` (TS) | ALL \| IN_TRANSIT \| STOPPED \| OFF_ROUTE |  | `src/components/map/types.ts` |
| `EtaTrend` (TS) | improving \| worsening \| stable |  | `src/components/map/hooks/useMapAlerts.ts` |
| `ArquivoRejeitado` (TS) | grande \| tipo |  | `src/components/orders/csvImport.ts` |
| `ID_COLUMNS` (TS) | 'orderId', 'order_id', 'OrderID', 'ID', 'id', 'lalamove_id', 'Número do Pedido', 'Order Number', |  | `src/components/orders/csvImport.ts` |
| `CSV_MIME_TIPOS` (TS) | 'text/csv', 'text/plain', 'application/vnd.ms-excel' |  | `src/components/orders/csvImport.ts` |
| `Step` (TS) | form \| quoting \| quoted \| creating \| done |  | `src/components/orders/newOrder/tipos.ts` |
| `ContractName` (TS) | lalamove-webhook \| evaluate-driver \| send-notification \| new-device-alert \| passkey-login \| passkey-register \| route-analyzer \| check-external-api \| test-notification \| geo-gateway \| check-driver-alerts \| escalate-alerts \| external-companies \| external-db-bridge \| get-mapbox-token \| lalamove-gateway \| lalamove-token-refresh \| llm-wh \| mcp-query \| simulate-driver-movement \| job-worker \| lalamove-api \| lalamove-uapi \| geo-admin \| login-guard \| web-vitals \| sms-callback \| send-manual-message \| password-reset-request \| zapp-callback \| dp-sync \| singu-sync \| mfa-session-log \| telemetry-csp-report |  | `src/contracts/schemas.generated.ts` |
| `HealthStatus` (TS) | ok \| degraded \| down \| unknown |  | `src/hooks/healthChecks.ts` |
| `ThemeMode` (TS) | light \| dark \| auto \| scheduled |  | `src/hooks/themeSettings.ts` |
| `MotionPreference` (TS) | auto \| on \| off |  | `src/hooks/useAccessibilitySettings.ts` |
| `FontSizePreference` (TS) | small \| medium \| large |  | `src/hooks/useAccessibilitySettings.ts` |
| `AchievementId` (TS) | first_approval \| speed_demon \| streak_5 \| streak_10 \| risk_master \| zero_alerts \| bulk_approver \| perfect_day \| early_bird \| night_owl |  | `src/hooks/useAchievementsSystem.tsx` |
| `AchievementRarity` (TS) | common \| uncommon \| rare \| epic \| legendary |  | `src/hooks/useAchievementsSystem.tsx` |
| `GroupBy` (TS) | none \| severity \| type \| time |  | `src/hooks/useAlertGrouping.ts` |
| `SortBy` (TS) | newest \| oldest \| severity |  | `src/hooks/useAlertGrouping.ts` |
| `ViewMode` (TS) | list \| compact |  | `src/hooks/useAlertGrouping.ts` |
| `SeverityFilter` (TS) | ALL \| CRITICAL \| WARNING \| INFO |  | `src/hooks/useAlertsUrlState.ts` |
| `GroupBy` (TS) | none \| severity \| type \| time |  | `src/hooks/useAlertsUrlState.ts` |
| `SortBy` (TS) | newest \| oldest \| severity |  | `src/hooks/useAlertsUrlState.ts` |
| `ViewMode` (TS) | list \| compact |  | `src/hooks/useAlertsUrlState.ts` |
| `ExternalTable` (TS) | companies \| customers \| suppliers \| carriers \| contacts \| supplier_branches \| employees |  | `src/hooks/useExternalData.ts` |
| `FusePreset` (TS) | strict \| balanced \| fuzzy |  | `src/hooks/useFuseSearch.ts` |
| `GeoProviderName` (TS) | mapbox \| google |  | `src/hooks/useGeoAdmin.ts` |
| `GeoFunction` (TS) | tiles \| autocomplete \| geocode \| reverse \| route \| matrix \| static \| snap \| isochrone \| optimization \| tilequery |  | `src/hooks/useGeoAdmin.ts` |
| `JOB_TYPES` (TS) | 'notification', 'email', 'whatsapp', 'slack', 'lalamove_sync', 'pod_fetch', 'evaluation', 'webhook', 'message_fallback', 'geo_backfill', 'route_plan', 'eta_refresh', |  | `src/hooks/useJobQueue.ts` |
| `FleetKind` (TS) | favorites \| blocked |  | `src/hooks/useLalamoveUapi.ts` |
| `TilesProvider` (TS) | mapbox \| google \| off |  | `src/hooks/useMapProviderPolicy.ts` |
| `MarkerDensity` (TS) | comfortable \| compact |  | `src/hooks/useMapSettings.ts` |
| `MapProvider` (TS) | mapbox-dark \| mapbox-sat \| osm \| esri-sat \| google-roadmap \| google-hybrid \| google-3d |  | `src/hooks/useMapSettings.ts` |
| `ChannelHealthStatus` (TS) | ok \| atencao \| instavel \| sem_dados |  | `src/hooks/useMessaging.ts` |
| `WHATSAPP_PROVIDERS` (TS) | 'zapp', 'evolution', 'off' |  | `src/hooks/useMessaging.ts` |
| `SMS_PROVIDERS` (TS) | 'none', 'zenvia', 'comtele', 'twilio' |  | `src/hooks/useMessaging.ts` |
| `MESSAGING_ROLES` (TS) | 'driver', 'operator', 'manager', 'admin', 'customer', 'guardian', |  | `src/hooks/useMessaging.ts` |
| `LEDGER_STATUSES` (TS) | 'queued', 'sent', 'delivered', 'read', 'failed', 'suppressed', 'expired', |  | `src/hooks/useMessaging.ts` |
| `OfflineSyncStatus` (TS) | syncing \| synced \| error |  | `src/hooks/useOfflineStorage.ts` |
| `NotificationPermission` (TS) | default \| granted \| denied |  | `src/hooks/usePushNotifications.ts` |
| `TelemetrySeverityFilter` (TS) | all \| slow \| very_slow \| error |  | `src/hooks/useQueryTelemetry.ts` |
| `TelemetryTimeFilter` (TS) | 1h \| 6h \| 24h \| 7d \| custom |  | `src/hooks/useQueryTelemetry.ts` |
| `PAGE_SIZE_OPTIONS` (TS) | 25, 50, 100 |  | `src/hooks/useRecentOrders.ts` |
| `SLOWindow` (TS) | 1h \| 24h \| 7d \| 30d |  | `src/hooks/useSLOMetrics.ts` |
| `SLOStatus` (TS) | healthy \| at_risk \| breached |  | `src/hooks/useSLOMetrics.ts` |
| `AlertPriority` (TS) | CRITICAL \| URGENT \| HIGH \| MEDIUM \| LOW |  | `src/hooks/useSoundSettings.ts` |
| `ToneType` (TS) | beep \| chime \| alert \| notification \| ping \| silent |  | `src/hooks/useSoundSettings.ts` |
| `TestNotificationChannel` (TS) | whatsapp \| email \| slack \| n8n \| zapp_grupo \| zapp |  | `src/hooks/useTestNotification.ts` |
| `PlataformaDeAtalho` (TS) | mac \| outros |  | `src/hooks/useVoltarComAtalho.ts` |
| `AcaoDaFila` (TS) | aprovar \| rejeitar \| proximo \| anterior |  | `src/lib/atalhosFila.ts` |
| `VARIANTES_ROTULO_VOLTAR` (TS) | 'icone', 'icone+texto' |  | `src/lib/experiment.ts` |
| `VARIANTES_FAB_MOBILE` (TS) | 'com', 'sem' |  | `src/lib/experiment.ts` |
| `NivelDeRisco` (TS) | BAIXO \| MEDIO \| ALTO \| CRITICO |  | `src/lib/indicadorDeRisco.ts` |
| `OrderOperation` (TS) | edit \| cancel \| priorityFee \| changeDriver |  | `src/lib/lalamoveOrderEdit.ts` |
| `CHANGE_DRIVER_REASONS` (TS) | 'DRIVER_UNRESPONSIVE', 'DRIVER_LATE', 'DRIVER_ASKED_CHANGE', 'DRIVER_RUDE', 'DRIVER_ASKED_FOR_MORE_MONEY', |  | `src/lib/lalamoveReasons.ts` |
| `CANCEL_ORDER_REASONS` (TS) | 'USER_REQUESTED', 'INCORRECT_ORDER_DETAILS', 'WRONG_ADDRESS', 'MISTAKEN_ORDER', 'PRICE_TOO_HIGH', 'DELIVERY_ETA_TOO_LONG', 'DRIVER_UNRESPONSIVE', 'DRIVER_LATE', 'DRIVER_ASKED_CANCEL', 'DRIVER_ASKED_FOR_MORE_MONEY', 'NO_CAPACITY', 'OTHER', |  | `src/lib/lalamoveReasons.ts` |
| `StageState` (TS) | done \| current \| pending \| skipped \| aborted |  | `src/lib/lalamoveTimeline.ts` |
| `OrderErrorField` (TS) | senderPhone \| recipientPhone \| schedule \| address |  | `src/lib/orderErrors.ts` |
| `UNSUPPORTED_OPERATORS` (TS) | '=', '^', '$', '!', "'", '\|', '~' |  | `src/lib/orderSearch.ts` |
| `PhoneKind` (TS) | mobile \| landline |  | `src/lib/phone.ts` |
| `PREVIEW_HOSTS_EXATOS` (TS) | 'lovableproject.com', 'lovableproject-dev.com', 'beta.lovable.dev', |  | `src/lib/previewHosts.ts` |
| `PREVIEW_HOSTS_SUFIXOS` (TS) | '.lovableproject.com', '.lovableproject-dev.com', '.beta.lovable.dev', |  | `src/lib/previewHosts.ts` |
| `PREVIEW_HOSTS_PREFIXOS` (TS) | "id-preview--", "preview--" |  | `src/lib/previewHosts.ts` |
| `RiskLevel` (TS) | LOW \| MEDIUM \| HIGH \| CRITICAL |  | `src/lib/riskLevel.ts` |
| `AppRole` (TS) | admin \| manager \| operator \| viewer |  | `src/lib/roles.ts` |
| `StatusLevel` (TS) | operational \| attention \| critical \| info |  | `src/lib/statusPalette.ts` |
| `TomDoTema` (TS) | primary \| accent \| success \| warning \| destructive \| muted |  | `src/lib/toneClasses.ts` |
| `SnapshotTone` (TS) | live \| fresh \| stale |  | `src/lib/uapiSnapshot.ts` |
| `UrgencyLevel` (TS) | normal \| attention \| urgent \| critical |  | `src/lib/urgency.ts` |
| `IDIOMAS_SUPORTADOS` (TS) | 'pt-BR', 'en', 'es' |  | `src/lib/userPreferences.ts` |
| `QueueDecision` (TS) | APPROVED \| REJECTED |  | `src/services/drivers.ts` |
| `ViaDeNavegacao` (TS) | menu \| breadcrumb \| back-button \| browser-back \| swipe \| shortcut \| deep-link \| fab \| search \| programatico \| desconhecida |  | `src/services/navigationTelemetry.ts` |
| `EVENTOS_DE_NAVEGACAO` (TS) | 'route_change', 'back_click', 'fab_click', 'browser_back', 'overlay_open', 'overlay_close', 'wizard_step', 'wizard_abandon', 'guard_blocked', 'dead_end', 'rage_click', 'task_start', 'task_end', 'click_grid', |  | `src/services/navigationTelemetry.ts` |
| `TAREFAS_CHAVE` (TS) | 'criar_pedido', 'aprovar_motorista', 'achar_pedido', 'responder_alerta', |  | `src/services/navigationTelemetry.ts` |
| `RiskLevel` (TS) | LOW = 'LOW', MEDIUM = 'MEDIUM', HIGH = 'HIGH', CRITICAL = 'CRITICAL' |  | `src/types/driver.ts` |
| `ProviderName` (TS) | google \| mapbox |  | `src/types/geo.ts` |
| `GeoFunction` (TS) | tiles \| autocomplete \| geocode \| reverse \| route \| matrix \| static \| snap \| isochrone \| optimization \| tilequery |  | `src/types/geo.ts` |
| `GeoPrecision` (TS) | exact \| high \| medium \| low \| unknown |  | `src/types/geo.ts` |
| `GeoMode` (TS) | searchbox \| geocoding |  | `src/types/geo.ts` |
| `GeoProfile` (TS) | driving-traffic \| driving \| walking \| cycling |  | `src/types/geo.ts` |
| `SERVICE_TYPES` (TS) | 'LALAGO', 'LALAPRO', 'LALAGOFOUR', 'CAR', 'CARFOURH', 'HATCHBACK', 'HATCHFOURH', 'UV_FIORINO', 'UV_4H', 'VAN', 'VANFOURH', 'TRUCK330', 'TRUCK3_5T', 'TRUCK_6H', |  | `src/types/lalamove.ts` |
| `CITY_CODES` (TS) | 'BR AJU', 'BR BEL', 'BR BHZ', 'BR BSB', 'BR CWB', 'BR FLN', 'BR FOR', 'BR GYN', 'BR MAO', 'BR POA', 'BR RAO', 'BR REC', 'BR RIO', 'BR SAO', 'BR SLZ', 'BR SSA', |  | `src/types/lalamove.ts` |
| `ORDER_STATUSES` (TS) | 'ASSIGNING_DRIVER', 'ON_GOING', 'PICKED_UP', 'DELIVERING', 'COMPLETED', 'CANCELED', 'REJECTED', 'EXPIRED', |  | `src/types/lalamove.ts` |
| `ITEM_CATEGORIES` (TS) | 'FOOD_PRODUCTS_OR_GROCERY', 'CONSTRUCTION_MATERIALS_OR_PARTS', 'RETAIL_AND_WHOLESALE_', 'FURNITURE_OR_HOME_APPLIANCES', 'FRAGILE_ITEMS', |  | `src/types/lalamove.ts` |
| `HANDLING_INSTRUCTIONS` (TS) | 'FRAGILE_OR_HANDLE_WITH_CARE', 'DO_NOT_STACK', 'KEEP_UPRIGHT', 'KEEP_DRY', 'NO_BENDING', |  | `src/types/lalamove.ts` |
| `UAPI_POD_STATUS` (TS) | 'PENDING', 'SIGNED', 'DELIVERED', 'FAILED', 'NOT_APPLICABLE' |  | `src/types/lalamove.ts` |
| `CircuitState` (TS) | CLOSED \| OPEN \| HALF-OPEN |  | `src/utils/circuitBreaker.ts` |
| `ContractVersion` (TS) | v1 \| v2 |  | `supabase/functions/_shared/contract.ts` |
| `TIPOS_PUBLICADOS` (TS) | 'corrida.status' |  | `supabase/functions/_shared/corridaEventos.ts` |
| `GeoPrecision` (TS) | exact \| high \| medium \| low \| unknown |  | `supabase/functions/_shared/geo-precision.ts` |
| `NetworkGuardReason` (TS) | OK \| COUNTRY_BLOCKED \| IP_NOT_WHITELISTED \| IP_BLOCKED \| WHITELIST_DISABLED |  | `supabase/functions/_shared/networkGuard.ts` |
| `IP_HEADERS` (TS) | 'cf-connecting-ip', 'x-vercel-forwarded-for', 'x-real-ip', 'x-forwarded-for', |  | `supabase/functions/_shared/networkGuard.ts` |
| `COUNTRY_HEADERS` (TS) | 'cf-ipcountry', 'x-vercel-ip-country' |  | `supabase/functions/_shared/networkGuard.ts` |
| `STATUS_WAITING_DRIVER` (TS) | 'PENDING', 'QUOTED', 'ASSIGNING_DRIVER' |  | `supabase/functions/_shared/order-status-vocabulary.ts` |
| `STATUS_GOING_TO_PICKUP` (TS) | 'MATCHED', 'ON_GOING' |  | `supabase/functions/_shared/order-status-vocabulary.ts` |
| `STATUS_PICKED_UP` (TS) | 'PICKED_UP', 'DELIVERING' |  | `supabase/functions/_shared/order-status-vocabulary.ts` |
| `STATUS_FINISHED` (TS) | 'COMPLETED', 'CANCELLED', 'REJECTED', 'EXPIRED' |  | `supabase/functions/_shared/order-status-vocabulary.ts` |
| `STATUS_CLOSED_ANY_SPELLING` (TS) | ...STATUS_FINISHED, 'CANCELED', 'DELIVERED', |  | `supabase/functions/_shared/order-status-vocabulary.ts` |
| `STATUS_IN_PROGRESS` (TS) | ...STATUS_GOING_TO_PICKUP, ...STATUS_PICKED_UP |  | `supabase/functions/_shared/order-status-vocabulary.ts` |
| `STATUS_LIVE` (TS) | ...STATUS_WAITING_DRIVER, ...STATUS_GOING_TO_PICKUP, ...STATUS_PICKED_UP, |  | `supabase/functions/_shared/order-status-vocabulary.ts` |
| `GEO_PICKUP_STATUSES` (TS) | ...STATUS_WAITING_DRIVER, ...STATUS_GOING_TO_PICKUP |  | `supabase/functions/_shared/order-status-vocabulary.ts` |
| `GEO_DELIVERY_STATUSES` (TS) | ...STATUS_PICKED_UP, ...STATUS_GOING_TO_PICKUP |  | `supabase/functions/_shared/order-status-vocabulary.ts` |
| `EstadoCircuito` (TS) | fechado \| aberto \| meia_abertura |  | `supabase/functions/_shared/resilienciaIntegracao.ts` |
| `RiskLevel` (TS) | LOW \| MEDIUM \| HIGH \| CRITICAL |  | `supabase/functions/_shared/risk.ts` |
| `ContractName` (TS) | lalamove-webhook \| evaluate-driver \| send-notification \| new-device-alert \| passkey-login \| passkey-register \| route-analyzer \| check-external-api \| test-notification \| geo-gateway \| check-driver-alerts \| escalate-alerts \| external-companies \| external-db-bridge \| get-mapbox-token \| lalamove-gateway \| lalamove-token-refresh \| llm-wh \| mcp-query \| simulate-driver-movement \| job-worker \| lalamove-api \| lalamove-uapi \| geo-admin \| login-guard \| web-vitals \| sms-callback \| send-manual-message \| password-reset-request \| zapp-callback \| dp-sync \| singu-sync \| mfa-session-log \| telemetry-csp-report |  | `supabase/functions/_shared/schemas.ts` |
| `TEMPLATE_VARS` (TS) | "pickup_contact_name", "delivery_contact_name", "driver_name", "driver_plate", "eta_min", "distance_m", "share_link", "order_ref", "pickup_address", "delivery_address", "static_map_url", "action_link", |  | `supabase/functions/_shared/template.ts` |
| `VehicleTypeEnum` (TS) | MOTORCYCLE \| CAR \| VAN \| TRUCK |  | `supabase/functions/_shared/vehicleType.ts` |
| `DeliveryStatus` (TS) | sent \| delivered \| failed \| unknown |  | `supabase/functions/_shared/channels/sms.ts` |
| `ErrorAction` (TS) | fallback \| retry \| give_up \| alert |  | `supabase/functions/_shared/channels/zapp.ts` |
| `CHANNEL_STATES` (TS) | "connected", "connecting", "down" |  | `supabase/functions/_shared/messaging/channel-state.ts` |
| `PlanAction` (TS) | send \| shadow \| suppress |  | `supabase/functions/_shared/messaging/dispatch.ts` |
| `DriverMessageReason` (TS) | sem_telefone \| opt_out \| sem_rota \| evento_desligado \| sem_template \| horario_silencio \| limite_motorista \| sem_canal_disponivel \| orcamento_estourado \| modo_sombra |  | `supabase/functions/_shared/messaging/dispatch.ts` |
| `IncidentType` (TS) | LATE_DELIVERY \| DAMAGE \| CUSTOMER_COMPLAINT \| OTHER |  | `supabase/functions/_shared/messaging/inbound-actions.ts` |
| `InboundIntent` (TS) | optout \| problem \| arrived \| collected \| on_the_way \| decline \| confirm |  | `supabase/functions/_shared/messaging/inbound.ts` |
| `InboundMediaKind` (TS) | proof \| damage \| other |  | `supabase/functions/_shared/messaging/inbound.ts` |
| `OPTOUT_KEYWORDS` (TS) | "sair", "parar", "descadastrar", "nao quero mais", |  | `supabase/functions/_shared/messaging/inbound.ts` |
| `BudgetLevel` (TS) | ok \| warn \| exceeded |  | `supabase/functions/_shared/messaging/ops-alerts.ts` |
| `MessageRole` (TS) | driver \| pickup_contact \| delivery_contact \| internal |  | `supabase/functions/_shared/messaging/router.ts` |
| `MessageChannel` (TS) | whatsapp \| sms \| email \| slack \| n8n |  | `supabase/functions/_shared/messaging/router.ts` |
| `IMMEDIATE_FALLBACK_REASONS` (TS) | "invalid_number", "instance_unavailable", "recipient_blocked", "channel_down", |  | `supabase/functions/_shared/messaging/router.ts` |
| `RATE_LIMIT_EXEMPT_EVENTS` (TS) | "DRIVER_ARRIVED_PICKUP", "DRIVER_ARRIVED_DELIVERY", |  | `supabase/functions/_shared/messaging/router.ts` |
| `MULTI_CHANNEL_EVENTS` (TS) | "ORDER_CANCELLED" |  | `supabase/functions/_shared/messaging/router.ts` |
| `BUDGET_EXEMPT_EVENTS` (TS) | "ORDER_CANCELLED" |  | `supabase/functions/_shared/messaging/router.ts` |
| `MotivoAssinatura` (TS) | sem_segredo \| sem_assinatura \| carimbo_invalido \| fora_da_janela \| assinatura_invalida |  | `supabase/functions/_shared/promo-tarefas/assinatura.ts` |
| `Dialeto` (TS) | kit \| corpo |  | `supabase/functions/_shared/promo-tarefas/assinatura.ts` |
| `ModoAssinatura` (TS) | estrito \| transicao |  | `supabase/functions/_shared/promo-tarefas/assinatura.ts` |
| `TIPOS_COM_CICLO` (TS) | 'os.fechada', 'triagem.ok', 'gravacao.concluida' |  | `supabase/functions/_shared/promo-tarefas/chaveNegocio.ts` |
| `KEYWORDS_SUPORTADAS` (TS) | '$schema', '$id', 'title', 'description', 'type', 'required', 'properties', 'additionalProperties', 'items', 'minItems', 'enum', 'minLength', 'minimum', 'format', |  | `supabase/functions/_shared/promo-tarefas/contrato.ts` |
| `FORMATOS_SUPORTADOS` (TS) | 'uuid', 'date-time', 'date' |  | `supabase/functions/_shared/promo-tarefas/contrato.ts` |
| `ModoEnvelope` (TS) | v1 \| v2 \| transicao |  | `supabase/functions/_shared/promo-tarefas/envelope.ts` |
| `ModoContrato` (TS) | off \| avisar \| exigir |  | `supabase/functions/_shared/promo-tarefas/eventos.ts` |
| `MOTIVOS_DE_CAMPO` (TS) | 'obrigatorio', // ausente ou null 'tipo_invalido', // veio número onde se espera texto, lista onde se espera objeto... 'vazio', // texto vazio, lista vazia 'formato_invalido', // não é uuid, data, `dominio.fato`... 'valor_invalido', // fora da lista de valores aceitos 'nao_previsto', // campo que o … |  | `supabase/functions/_shared/promo-tarefas/validacao.ts` |
| `DestinoDaAvaliacao` (TS) | BLOQUEIO \| FILA_MANUAL \| NADA |  | `supabase/functions/evaluate-driver/fila.ts` |
| `TOKEN_ADMIN_SCOPES` (TS) | "tokens:write", "tokens:read" |  | `supabase/functions/geo-admin/rotation.ts` |
| `ErrorOutcome` (TS) | ok \| error \| skipped |  | `supabase/functions/geo-gateway/error-monitor.ts` |
| `ProviderName` (TS) | google \| mapbox |  | `supabase/functions/geo-gateway/providers/types.ts` |
| `GeoFunction` (TS) | tiles \| autocomplete \| geocode \| reverse \| route \| matrix \| static \| snap \| isochrone \| optimization \| tilequery |  | `supabase/functions/geo-gateway/providers/types.ts` |
| `CHANGE_DRIVER_REASONS` (TS) | 'DRIVER_UNRESPONSIVE', 'DRIVER_LATE', 'DRIVER_ASKED_CHANGE', 'DRIVER_RUDE', 'DRIVER_ASKED_FOR_MORE_MONEY', |  | `supabase/functions/lalamove-api/index.ts` |
| `GatewayTarget` (TS) | unified \| uapi |  | `supabase/functions/lalamove-gateway/route.ts` |
| `SilenceReason` (TS) | fresh \| silent \| never |  | `supabase/functions/lalamove-token-refresh/integration-watchdog.ts` |
| `SnapshotHealthReason` (TS) | fresh \| stale \| empty |  | `supabase/functions/lalamove-token-refresh/snapshot-watchdog.ts` |
| `CRITICAL_SNAPSHOT_RESOURCES` (TS) | 'wallet_balance', 'wallet_flow_list', 'coupon_list_web', 'order_list_new', 'get_fleet', |  | `supabase/functions/lalamove-token-refresh/snapshot-watchdog.ts` |
| `ACOES_NA_FILA` (TS) | 'favorite-driver', 'block-driver', 'rate-driver', 'exchange-coupon', |  | `supabase/functions/lalamove-uapi/escritaUapi.ts` |
| `DeliveryDecision` (TS) | new \| legacy-retry \| duplicate |  | `supabase/functions/lalamove-webhook/index.ts` |
| `LoginGuardAction` (TS) | check \| record \| clear |  | `supabase/functions/login-guard/index.ts` |
| `TipoDesafio` (TS) | login \| registration |  | `supabase/functions/passkey-login/limite.ts` |
| `FALLBACK_CHANNELS` (TS) | "whatsapp", "email", "slack", "sms", "n8n" |  | `supabase/functions/send-notification/fallback-channels.ts` |
| `RecipientRole` (TS) | pickup_contact \| delivery_contact \| internal |  | `supabase/functions/send-notification/recipients.ts` |
| `Canal` (TS) | whatsapp \| email \| slack \| n8n \| zapp_grupo \| zapp |  | `supabase/functions/test-notification/resolveDestino.ts` |
| `ErrorAction` (TS) | fallback \| retry \| give_up \| alert |  | `supabase/functions/zapp-callback/payload.ts` |
| `CALLBACK_EVENTS` (TS) | "message.status", "message.inbound", "message.outbound_manual", "channel.status", "contact.optout", |  | `supabase/functions/zapp-callback/payload.ts` |
| `PROVIDER_STATUSES` (TS) | "queued", "sent", "delivered", "read", "failed", "uncertain", |  | `supabase/functions/zapp-callback/payload.ts` |

## Dados de referência (seed — planos, categorias, perfis fixos)

_nenhum item encontrado_

## Auditoria de consistência (código × schema) — trate como NÃO VERIFICADO

> `status`: inclui estados só de UI/realtime (ex.: `uploading`, `SUBSCRIBED`) que nunca vão ao banco — confira o arquivo antes de concluir que falta valor no enum.

| Tipo | Problema | Onde |
|---|---|---|
| status | valor `start` para `step` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/auth/MFAEnroll.tsx` |
| status | valor `scan` para `step` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/auth/MFAEnroll.tsx` |
| status | valor `verified` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/auth/MFASettings.tsx`<br>`compara:src/hooks/useMFA.ts`<br>`compara:src/pages/SecurityDashboardPage.tsx`<br>`compara:supabase/functions/lalamove-uapi/index.ts` |
| status | valor `undelivered` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/orders/orderDetail/CommunicationSection.tsx` |
| status | valor `Entregue` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/ui/hover-preview.tsx` |
| status | valor `Disponível` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/ui/hover-preview.tsx` |
| status | valor `completed` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/ui/timeline-item.tsx` |
| status | valor `in_progress` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/ui/timeline-item.tsx` |
| status | valor `fulfilled` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/hooks/useDashboardStats.ts`<br>`compara:src/hooks/useLalamove.ts` |
| status | valor `DLQ` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/hooks/useJobQueue.ts` |
| status | valor `SUBSCRIBED` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/lib/activeDeliveries.ts` |
| status | valor `number` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/lib/geo-gateway.ts` |
| status | valor `PROCESSING` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:src/pages/JobQueuePage.tsx` |
| status | valor `Situação` para `status` usado no código não existe em nenhum enum do banco/TS | `escreve:src/pages/externalData/ExternalRecordDialog.tsx` |
| status | valor `falha` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:supabase/functions/_shared/channels/sms.ts` |
| status | valor `enviado` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:supabase/functions/_shared/channels/sms.ts` |
| status | valor `string` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:supabase/functions/_shared/channels/zapp.ts`<br>`compara:supabase/functions/lalamove-api/index.ts`<br>`compara:supabase/functions/lalamove-api/proofsSync.ts`<br>`compara:supabase/functions/zapp-callback/ledger.ts` |
| status | valor `valid` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:supabase/functions/_shared/messaging/notify-driver.ts` |
| status | valor `invalid` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:supabase/functions/_shared/messaging/notify-driver.ts`<br>`escreve:supabase/functions/job-worker/index.ts` |
| status | valor `ZERO_RESULTS` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:supabase/functions/geo-gateway/providers/google.ts` |
| status | valor `OVER_QUERY_LIMIT` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:supabase/functions/geo-gateway/providers/google.ts` |
| status | valor `REQUEST_DENIED` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:supabase/functions/geo-gateway/providers/google.ts` |
| status | valor `update_error` para `status` usado no código não existe em nenhum enum do banco/TS | `escreve:supabase/functions/job-worker/index.ts` |
| status | valor `updated` para `status` usado no código não existe em nenhum enum do banco/TS | `escreve:supabase/functions/job-worker/index.ts` |
| status | valor `planned` para `status` usado no código não existe em nenhum enum do banco/TS | `escreve:supabase/functions/job-worker/index.ts` |
| status | valor `refreshed` para `status` usado no código não existe em nenhum enum do banco/TS | `escreve:supabase/functions/job-worker/index.ts` |
| status | valor `geocoded` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:supabase/functions/job-worker/index.ts` |
| status | valor `not_found` para `status` usado no código não existe em nenhum enum do banco/TS | `compara:supabase/functions/job-worker/index.ts` |
| status | valor `DRIVER_CHANGED` para `status` usado no código não existe em nenhum enum do banco/TS | `escreve:supabase/functions/lalamove-api/index.ts` |
| status | valor `succeeded` para `last_status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/health/CronJobsHealthPanel.tsx` |
| status | valor `INACTIVE` para `tracking_status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/map/hooks/useTrackingData.ts` |
| status | valor `ACTIVE` para `tracking_status` usado no código não existe em nenhum enum do banco/TS | `compara:src/components/orders/orderDetail/useOrderDetailData.ts`<br>`escreve:supabase/functions/lalamove-api/driverPosition.ts`<br>`filtra:src/hooks/useSLAMetrics.ts`<br>`filtra:src/lib/activeDeliveries.ts` |
| status | valor `joined` para `state` usado no código não existe em nenhum enum do banco/TS | `compara:src/hooks/healthChecks.ts` |
| status | valor `installed` para `state` usado no código não existe em nenhum enum do banco/TS | `compara:src/hooks/useServiceWorker.ts` |
| status | valor `object` para `state` usado no código não existe em nenhum enum do banco/TS | `compara:src/lib/voltaNavegacao.ts` |
| status | valor `UF` para `state` usado no código não existe em nenhum enum do banco/TS | `escreve:src/pages/externalData/ExternalRecordDialog.tsx` |
| status | valor `suspended` para `state` usado no código não existe em nenhum enum do banco/TS | `compara:src/utils/alertSounds.ts` |
| status | valor `string` para `lalamove_status` usado no código não existe em nenhum enum do banco/TS | `compara:supabase/functions/lalamove-webhook/orderStatusUpdate.ts` |
| status | valor `valid` para `whatsapp_status` usado no código não existe em nenhum enum do banco/TS | `escreve:supabase/functions/zapp-callback/ledger.ts` |
| status | valor `invalid` para `whatsapp_status` usado no código não existe em nenhum enum do banco/TS | `escreve:supabase/functions/zapp-callback/ledger.ts` |
| coluna | coluna `blacklist_reason` usada no código não existe no schema de `drivers` |  |
| coluna | coluna `blacklisted` usada no código não existe no schema de `drivers` |  |
| coluna | coluna `completed_deliveries` usada no código não existe no schema de `drivers` |  |
| coluna | coluna `count` usada no código não existe no schema de `drivers` |  |
| coluna | coluna `created_at` usada no código não existe no schema de `drivers` |  |
| coluna | coluna `failure_rate` usada no código não existe no schema de `drivers` |  |
| coluna | coluna `phone` usada no código não existe no schema de `drivers` |  |
| coluna | coluna `photo_url` usada no código não existe no schema de `drivers` |  |
| coluna | coluna `preferred_channel` usada no código não existe no schema de `drivers` |  |
| coluna | coluna `rating` usada no código não existe no schema de `drivers` |  |
| coluna | coluna `risk_level` usada no código não existe no schema de `drivers` |  |
| coluna | coluna `risk_score` usada no código não existe no schema de `drivers` |  |
| coluna | coluna `status` usada no código não existe no schema de `drivers` |  |
| coluna | coluna `success_rate` usada no código não existe no schema de `drivers` |  |
| coluna | coluna `total_deliveries` usada no código não existe no schema de `drivers` |  |
| coluna | coluna `vehicle_plate` usada no código não existe no schema de `drivers` |  |
| coluna | coluna `vehicle_type` usada no código não existe no schema de `drivers` |  |
| coluna | coluna `whatsapp_status` usada no código não existe no schema de `drivers` |  |
| coluna | coluna `whitelisted` usada no código não existe no schema de `drivers` |  |
| coluna | coluna `auto_notify_supplier` usada no código não existe no schema de `lalamove_orders` |  |
| coluna | coluna `created_at` usada no código não existe no schema de `lalamove_orders` |  |
| coluna | coluna `currency` usada no código não existe no schema de `lalamove_orders` |  |
| coluna | coluna `customer_name` usada no código não existe no schema de `lalamove_orders` |  |
| coluna | coluna `delay_minutes` usada no código não existe no schema de `lalamove_orders` |  |
| coluna | coluna `delivery_address` usada no código não existe no schema de `lalamove_orders` |  |
| coluna | coluna `delivery_latitude` usada no código não existe no schema de `lalamove_orders` |  |
| coluna | coluna `delivery_longitude` usada no código não existe no schema de `lalamove_orders` |  |
| coluna | coluna `distance_meters` usada no código não existe no schema de `lalamove_orders` |  |
| coluna | coluna `driver_id` usada no código não existe no schema de `lalamove_orders` |  |
| coluna | coluna `estimated_delivery` usada no código não existe no schema de `lalamove_orders` |  |
| coluna | coluna `internal_order_id` usada no código não existe no schema de `lalamove_orders` |  |
| coluna | coluna `lalamove_id` usada no código não existe no schema de `lalamove_orders` |  |
| coluna | coluna `lalamove_order_id` usada no código não existe no schema de `lalamove_orders` |  |
| coluna | coluna `metadata` usada no código não existe no schema de `lalamove_orders` |  |
| coluna | coluna `pickup_address` usada no código não existe no schema de `lalamove_orders` |  |
| coluna | coluna `pickup_contact_name` usada no código não existe no schema de `lalamove_orders` |  |
| coluna | coluna `pickup_latitude` usada no código não existe no schema de `lalamove_orders` |  |
| coluna | coluna `pickup_longitude` usada no código não existe no schema de `lalamove_orders` |  |
| coluna | coluna `pod_received` usada no código não existe no schema de `lalamove_orders` |  |
| coluna | coluna `priority_fee` usada no código não existe no schema de `lalamove_orders` |  |
| coluna | coluna `scheduled_at` usada no código não existe no schema de `lalamove_orders` |  |
| coluna | coluna `service_type` usada no código não existe no schema de `lalamove_orders` |  |
| coluna | coluna `supplier_contact` usada no código não existe no schema de `lalamove_orders` |  |
| coluna | coluna `total_cost` usada no código não existe no schema de `lalamove_orders` |  |
| coluna | coluna `vehicle_type` usada no código não existe no schema de `lalamove_orders` |  |
| coluna | coluna `assigned_at` usada no código não existe no schema de `user_roles` |  |
| coluna | coluna `assigned_by` usada no código não existe no schema de `user_roles` |  |
| coluna | coluna `created_at` usada no código não existe no schema de `user_roles` |  |
| coluna | coluna `id` usada no código não existe no schema de `user_roles` |  |
| coluna | coluna `notes` usada no código não existe no schema de `user_roles` |  |
| coluna | coluna `updated_at` usada no código não existe no schema de `user_roles` |  |
| coluna | coluna `address` usada no código não existe no schema de `contacts` |  |
| coluna | coluna `created_at` usada no código não existe no schema de `contacts` |  |
| coluna | coluna `last_used_at` usada no código não existe no schema de `contacts` |  |
| coluna | coluna `updated_at` usada no código não existe no schema de `contacts` |  |
| coluna | coluna `usage_count` usada no código não existe no schema de `contacts` |  |
| coluna | coluna `acknowledged_at` usada no código não existe no schema de `alerts` |  |
| coluna | coluna `is_dismissed` usada no código não existe no schema de `alerts` |  |
| coluna | coluna `changed_by` usada no código não existe no schema de `lalamove_status_history` |  |
| coluna | coluna `created_at` usada no código não existe no schema de `lalamove_status_history` |  |
| coluna | coluna `notes` usada no código não existe no schema de `lalamove_status_history` |  |
| coluna | coluna `eta_updated_at` usada no código não existe no schema de `active_tracking` |  |
| coluna | coluna `is_stopped` usada no código não existe no schema de `active_tracking` |  |
| coluna | coluna `route_provider` usada no código não existe no schema de `active_tracking` |  |
| coluna | coluna `speed` usada no código não existe no schema de `active_tracking` |  |
| coluna | coluna `tracking_ended_at` usada no código não existe no schema de `active_tracking` |  |
| coluna | coluna `error_message` usada no código não existe no schema de `webhook_events` |  |
| coluna | coluna `event_type` usada no código não existe no schema de `webhook_events` |  |
| coluna | coluna `idempotency_key` usada no código não existe no schema de `webhook_events` |  |
| coluna | coluna `lalamove_order_id` usada no código não existe no schema de `webhook_events` |  |
| coluna | coluna `processed` usada no código não existe no schema de `webhook_events` |  |
| coluna | coluna `raw_payload` usada no código não existe no schema de `webhook_events` |  |
| coluna | coluna `received_at` usada no código não existe no schema de `webhook_events` |  |
| coluna | coluna `config` usada no código não existe no schema de `alert_configurations` |  |
| coluna | coluna `driver_name` usada no código não existe no schema de `driver_approval_queue` |  |
| coluna | coluna `requested_at` usada no código não existe no schema de `driver_approval_queue` |  |
| coluna | coluna `late_tolerance_min` usada no código não existe no schema de `geo_defaults` |  |
| coluna | coluna `quiet_hours_end` usada no código não existe no schema de `geo_defaults` |  |
| coluna | coluna `quiet_hours_start` usada no código não existe no schema de `geo_defaults` |  |
| coluna | coluna `quiet_hours_tz` usada no código não existe no schema de `geo_defaults` |  |
| coluna | coluna `updated_at` usada no código não existe no schema de `geo_defaults` |  |
| coluna | coluna `updated_by` usada no código não existe no schema de `geo_defaults` |  |
| coluna | coluna `created_at` usada no código não existe no schema de `driver_incidents` |  |
| coluna | coluna `evidence_urls` usada no código não existe no schema de `driver_incidents` |  |
| coluna | coluna `metadata` usada no código não existe no schema de `driver_incidents` |  |
| coluna | coluna `order_id` usada no código não existe no schema de `driver_incidents` |  |
| coluna | coluna `reported_by` usada no código não existe no schema de `driver_incidents` |  |
| coluna | coluna `resolution_notes` usada no código não existe no schema de `driver_incidents` |  |
| coluna | coluna `resolved` usada no código não existe no schema de `driver_incidents` |  |
| coluna | coluna `resolved_at` usada no código não existe no schema de `driver_incidents` |  |
| coluna | coluna `completed_at` usada no código não existe no schema de `job_queue` |  |
| coluna | coluna `created_by` usada no código não existe no schema de `job_queue` |  |
| coluna | coluna `dead_letter_reason` usada no código não existe no schema de `job_queue` |  |
| coluna | coluna `dead_lettered_at` usada no código não existe no schema de `job_queue` |  |
| coluna | coluna `dedup_key` usada no código não existe no schema de `job_queue` |  |
| coluna | coluna `error_stack` usada no código não existe no schema de `job_queue` |  |
| coluna | coluna `next_retry_at` usada no código não existe no schema de `job_queue` |  |
| coluna | coluna `started_at` usada no código não existe no schema de `job_queue` |  |
| coluna | coluna `type` usada no código não existe no schema de `job_queue` |  |
| coluna | coluna `updated_at` usada no código não existe no schema de `job_queue` |  |
| coluna | coluna `monthly_budget_cents` usada no código não existe no schema de `messaging_settings` |  |
| coluna | coluna `pilot_mode` usada no código não existe no schema de `messaging_settings` |  |
| coluna | coluna `quiet_hours_by_role` usada no código não existe no schema de `messaging_settings` |  |
| coluna | coluna `shadow_mode` usada no código não existe no schema de `messaging_settings` |  |
| coluna | coluna `sms_fallback_after_min` usada no código não existe no schema de `messaging_settings` |  |
| coluna | coluna `sms_provider` usada no código não existe no schema de `messaging_settings` |  |
| coluna | coluna `updated_at` usada no código não existe no schema de `messaging_settings` |  |
| coluna | coluna `updated_by` usada no código não existe no schema de `messaging_settings` |  |
| coluna | coluna `whatsapp_provider` usada no código não existe no schema de `messaging_settings` |  |
| coluna | coluna `created_at` usada no código não existe no schema de `notification_optouts` |  |
| coluna | coluna `created_by` usada no código não existe no schema de `notification_optouts` |  |
| coluna | coluna `created_at` usada no código não existe no schema de `permissions` |  |
| coluna | coluna `description` usada no código não existe no schema de `permissions` |  |
| coluna | coluna `module` usada no código não existe no schema de `permissions` |  |
| coluna | coluna `name` usada no código não existe no schema de `permissions` |  |
| coluna | coluna `added_by` usada no código não existe no schema de `ip_whitelist` |  |
| coluna | coluna `cidr_range` usada no código não existe no schema de `ip_whitelist` |  |
| coluna | coluna `created_at` usada no código não existe no schema de `ip_whitelist` |  |
| coluna | coluna `is_active` usada no código não existe no schema de `ip_whitelist` |  |
| coluna | coluna `updated_at` usada no código não existe no schema de `ip_whitelist` |  |
| coluna | coluna `browser` usada no código não existe no schema de `user_devices` |  |
| coluna | coluna `created_at` usada no código não existe no schema de `user_devices` |  |
| coluna | coluna `device_name` usada no código não existe no schema de `user_devices` |  |
| coluna | coluna `first_seen_at` usada no código não existe no schema de `user_devices` |  |
| coluna | coluna `ip_address` usada no código não existe no schema de `user_devices` |  |
| coluna | coluna `is_trusted` usada no código não existe no schema de `user_devices` |  |
| coluna | coluna `last_seen_at` usada no código não existe no schema de `user_devices` |  |
| coluna | coluna `location_city` usada no código não existe no schema de `user_devices` |  |
| coluna | coluna `location_country` usada no código não existe no schema de `user_devices` |  |
| coluna | coluna `os` usada no código não existe no schema de `user_devices` |  |
| coluna | coluna `user_agent` usada no código não existe no schema de `user_devices` |  |
| coluna | coluna `address` usada no código não existe no schema de `lalamove_stops` |  |
| coluna | coluna `completed_at` usada no código não existe no schema de `lalamove_stops` |  |
| coluna | coluna `latitude` usada no código não existe no schema de `lalamove_stops` |  |
| coluna | coluna `longitude` usada no código não existe no schema de `lalamove_stops` |  |
| coluna | coluna `pod_delivered_at` usada no código não existe no schema de `lalamove_stops` |  |
| coluna | coluna `pod_image_url` usada no código não existe no schema de `lalamove_stops` |  |
| coluna | coluna `pod_status` usada no código não existe no schema de `lalamove_stops` |  |
| coluna | coluna `stop_id` usada no código não existe no schema de `lalamove_stops` |  |
| coluna | coluna `driver_id` usada no código não existe no schema de `driver_locations` |  |
| coluna | coluna `collected_at` usada no código não existe no schema de `lalamove_uapi_snapshot` |  |
| coluna | coluna `resource` usada no código não existe no schema de `lalamove_uapi_snapshot` |  |
| coluna | coluna `updated_at` usada no código não existe no schema de `lalamove_uapi_snapshot` |  |
| coluna | coluna `recipient` usada no código não existe no schema de `alerts_sent` |  |
| coluna | coluna `sent_at` usada no código não existe no schema de `alerts_sent` |  |
| tabela | tabela `...` usada no código não existe nas migrations/types do repo | `scripts/ci/check-camadas.mjs` |
| tabela | tabela `a` usada no código não existe nas migrations/types do repo | `scripts/ci/gerar-matriz-edge-tabela.unit.mjs` |
| tabela | tabela `alert_configurations_operator_view` usada no código não existe nas migrations/types do repo | `src/hooks/useAlertConfigurations.ts`<br>`src/hooks/useAlertSettings.ts` |
| tabela | tabela `fantasma` usada no código não existe nas migrations/types do repo | `scripts/ai-context/cenarios.mjs` |
| tabela | tabela `ignorada` usada no código não existe nas migrations/types do repo | `scripts/ci/gerar-matriz-edge-tabela.unit.mjs` |
| tabela | tabela `information_schema.tables` usada no código não existe nas migrations/types do repo | `scripts/legacy/list-tables.ts` |
| tabela | tabela `orders` usada no código não existe nas migrations/types do repo | `scripts/ci/check-camadas.unit.mjs`<br>`scripts/ci/gerar-matriz-edge-tabela.unit.mjs` |
| tabela | tabela `profiles` usada no código não existe nas migrations/types do repo | `scripts/ci/gerar-matriz-edge-tabela.unit.mjs` |
| tabela | tabela `shared_nao_conta` usada no código não existe nas migrations/types do repo | `scripts/ci/gerar-matriz-edge-tabela.unit.mjs` |
| tabela | tabela `so_teste` usada no código não existe nas migrations/types do repo | `scripts/ai-context/cenarios.mjs` |
| tabela | tabela `t` usada no código não existe nas migrations/types do repo | `scripts/ai-context/cenarios.mjs` |
| tabela | tabela `t1` usada no código não existe nas migrations/types do repo | `scripts/ai-context/cenarios.mjs` |
| tabela | tabela `tabela` usada no código não existe nas migrations/types do repo | `scripts/ci/gerar-matriz-edge-tabela.mjs`<br>`scripts/inventario/gerar-banco.mjs`<br>`scripts/inventario/gerar-repo.mjs` |
| tabela | tabela `tx` usada no código não existe nas migrations/types do repo | `scripts/ai-context/cenarios.mjs` |
| tabela | tabela `x` usada no código não existe nas migrations/types do repo | `scripts/ci/check-camadas.unit.mjs`<br>`scripts/db-audit/supabase-usage-guard.mjs`<br>`scripts/inventario/gerar-rotas.mjs` |
| rls | `evento_destinos`: RLS ligado sem nenhuma política → só service_role acessa |  |
| rls | `geo_budget`: RLS ligado sem nenhuma política → só service_role acessa | `src/hooks/useGeoAdmin.ts` |
| rls | `geo_cache`: RLS ligado sem nenhuma política → só service_role acessa |  |
| rls | `geo_defaults`: RLS ligado sem nenhuma política → só service_role acessa | `src/hooks/useGeoAdmin.ts` |
| rls | `geo_price_list`: RLS ligado sem nenhuma política → só service_role acessa | `src/hooks/useGeoAdmin.ts` |
| rls | `geo_settings`: RLS ligado sem nenhuma política → só service_role acessa | `src/hooks/useGeoAdmin.ts`<br>`src/hooks/useMapProviderPolicy.ts` |
| rls | `lalamove_uapi_sessions`: RLS ligado sem nenhuma política → só service_role acessa | `src/hooks/useUAPIImport.ts` |
| rls | `lalamove_uapi_statement_item`: RLS ligado sem nenhuma política → só service_role acessa |  |
| edge | edge function `edge` invocada mas não existe em supabase/functions/ | `scripts/inventario/gerar-rotas.mjs` |
| edge | edge function `inexistente` invocada mas não existe em supabase/functions/ | `scripts/ai-context/cenarios.mjs` |
| edge | edge function `nada` invocada mas não existe em supabase/functions/ | `scripts/ai-context/cenarios.mjs` |
| rpc | RPC `arquivar_registro` chamada mas não definida nas migrations/types | `src/lib/arquivar.ts` |
| rpc | RPC `demo` chamada mas não definida nas migrations/types | `scripts/supabase_snapshot/test_snapshot.py` |
| rpc | RPC `exec_sql` chamada mas não definida nas migrations/types | `scripts/legacy/fix-dashboard-via-api.ts`<br>`scripts/legacy/list-tables.ts` |
| rpc | RPC `fn` chamada mas não definida nas migrations/types | `scripts/supabase_snapshot/snapshot.py` |
| rpc | RPC `funcao` chamada mas não definida nas migrations/types | `scripts/ci/gerar-matriz-edge-tabela.mjs` |
| rpc | RPC `get_order_stats` chamada mas não definida nas migrations/types | `scripts/ai-context/gerar.unit.mjs` |
| rpc | RPC `nome` chamada mas não definida nas migrations/types | `scripts/ci/gerar-matriz-edge-tabela.mjs`<br>`scripts/supabase_snapshot/snapshot.py` |
| rpc | RPC `promo_corrida_do_loggi_motorista` chamada mas não definida nas migrations/types | `supabase/functions/_shared/pedidoCorrida.ts` |
| rpc | RPC `r1` chamada mas não definida nas migrations/types | `scripts/ai-context/cenarios.mjs` |
| rpc | RPC `rpc_inexistente` chamada mas não definida nas migrations/types | `scripts/ai-context/gerar.unit.mjs` |
| rpc | RPC `y` chamada mas não definida nas migrations/types | `scripts/db-audit/supabase-usage-guard.mjs` |
| dinâmico | 1 chamada(s) `.from(variável)` — tabela só conhecida em runtime | `scripts/seed-database.ts` |
| dinâmico | 6 chamada(s) `.from(variável)` — tabela só conhecida em runtime | `scripts/ci/gerar-matriz-edge-tabela.mjs` |
| dinâmico | 2 chamada(s) `.from(variável)` — tabela só conhecida em runtime | `scripts/ci/gerar-matriz-edge-tabela.unit.mjs` |
| dinâmico | 1 chamada(s) `.from(variável)` — tabela só conhecida em runtime | `scripts/inventario/gerar-banco.mjs` |
| dinâmico | 1 chamada(s) `.from(variável)` — tabela só conhecida em runtime | `scripts/inventario/gerar-rotas.mjs` |
| dinâmico | 2 chamada(s) `.from(variável)` — tabela só conhecida em runtime | `scripts/regras_negocio/generate.py` |
| dinâmico | 1 chamada(s) `.from(variável)` — tabela só conhecida em runtime | `src/integrations/supabase/client.ts` |
| dinâmico | 3 chamada(s) `.from(variável)` — tabela só conhecida em runtime | `supabase/functions/external-companies/index.ts` |
| dinâmico | 3 chamada(s) `.from(variável)` — tabela só conhecida em runtime | `supabase/functions/external-db-bridge/index.ts` |
| dinâmico | 1 chamada(s) `.from(variável)` — tabela só conhecida em runtime | `supabase/functions/lalamove-webhook/orderStatusUpdate.test.ts` |
| segurança | função `cleanup_old_system_logs` é SECURITY DEFINER sem `set search_path` (risco de escalação) | `supabase/migrations/20251226000001_create_system_logs.sql` |
| segurança | função `run_rls_security_audit` é SECURITY DEFINER sem `set search_path` (risco de escalação) | `supabase/migrations/20260513180724_3f8df4ed-2b79-4254-a66e-c07ac0297cfe.sql` |
| segurança | função `admin_list_user_roles` é SECURITY DEFINER sem `set search_path` (risco de escalação) | `supabase/migrations/20270104000200_recupera_rpcs_aplicadas_sem_migration.sql` |
| segurança | função `admin_revoke_user_role` é SECURITY DEFINER sem `set search_path` (risco de escalação) | `supabase/migrations/20270104000200_recupera_rpcs_aplicadas_sem_migration.sql` |
| segurança | função `mcp_exec` é SECURITY DEFINER sem `set search_path` (risco de escalação) | `supabase/migrations/20270104000200_recupera_rpcs_aplicadas_sem_migration.sql` |
| segurança | função `mcp_exec_many` é SECURITY DEFINER sem `set search_path` (risco de escalação) | `supabase/migrations/20270104000200_recupera_rpcs_aplicadas_sem_migration.sql` |
| webhook | edge function `passkey-login` processa eventos de webhook sem sinal de idempotência (evento duplicado = efeito duplicado) | `supabase/functions/passkey-login/index.ts` |

## Lacunas — o que este contexto NÃO consegue responder (perguntas para o dono do negócio)

- Nenhuma regra manual em `manual/`: prazos, limites, exceções comerciais, quem aprova o quê — só o negócio sabe.
- `lalamove_orders.status` tem valores ['PENDING', 'ASSIGNING_DRIVER', 'ON_GOING', 'PICKED_UP', 'COMPLETED', 'CANCELLED', 'REJECTED', 'EXPIRED'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `lalamove_orders.lalamove_status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `lalamove_status_history.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `lalamove_status_history.old_status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `driver_approval_queue.status` tem valores ['PENDING', 'APPROVED', 'REJECTED'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `active_tracking.tracking_status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `job_queue.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `password_reset_requests.status` tem valores ['approved', 'pending', 'rejected'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `lalamove_stop_proofs.pod_status` tem valores ['NOT_REQUIRED', 'delivered', 'failed', 'pending'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `lalamove_stop_proofs.pop_status` tem valores ['NOT_REQUIRED', 'failed', 'pending', 'picked_up'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `lalamove_stop_proofs.delivery_code_status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `lalamove_rate_limits.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `order_geo_events.notification_status` tem valores ['cancelled', 'deferred', 'failed', 'no_recipient', 'queued', 'sent', 'skipped'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `cache_refresh_log.status` tem valores ['failed', 'running', 'success'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `notification_messages.status` tem valores ['delivered', 'expired', 'failed', 'queued', 'read', 'sent', 'suppressed', 'uncertain'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `ext_empresas.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `ext_colaboradores.status` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `lalamove_quotations.status` tem valores ['CONSUMED', 'EXPIRED', 'QUOTED'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `lalamove_uapi_write_queue.status` tem valores ['falhou', 'feito', 'pendente', 'processando'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `outbox_entregas.status` tem valores ['entregue', 'enviando', 'erro', 'morto', 'pendente'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `acesso_usuario.situacao` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `tarefa_colunas.status` tem valores ['backlog', 'cancelled', 'doing', 'done', 'todo', 'waiting'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `tarefas.status` tem valores ['backlog', 'cancelled', 'doing', 'done', 'todo', 'waiting'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `tarefas.status_mudou_em` é uma coluna de status sem enum/CHECK — os valores válidos e as transições permitidas não estão no banco.
- `tarefa_ferias.situacao` tem valores ['cancelada', 'encerrada', 'marcada'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `tarefa_robo_execucoes.status` tem valores ['erro', 'ignorada', 'morta', 'ok', 'pendente'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- `tarefa_robo_passos.status` tem valores ['desfeito', 'erro', 'ok', 'pulado', 'sem_destino'] mas nenhum mapa de transições foi encontrado no código — a ordem permitida (ex.: pago → cancelado?) não está declarada.
- 40/132 tabelas sem `COMMENT ON TABLE` — o significado de negócio não está no schema: `outbox`, `outbox_entregas`, `evento_inbox`, `evento_publicacao_falha`, `evento_inbox_erros`, `contratos_produzidos`, `acesso_usuario`, `acesso_papeis`, `acesso_delegacao`, `acesso_auditoria`, `tarefa_feriados`, `tarefa_quadros` …
- Há tabelas usadas no código sem migration no repo — o schema real pode ter sido alterado pelo painel.

## Regras manuais presentes

_nenhuma — copie `manual/TEMPLATE-regras-de-negocio.md`_
