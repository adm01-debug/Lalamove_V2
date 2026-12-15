# Auditoria A — Frontend (src/) × código real — 05/12/2026

Base: `main` @ 9de05fa. Somente leitura. Evidência = arquivo:linha no checkout local.
Cruzado com `docs/auditorias/PENDENCIAS_DOCS_X_REALIDADE_2026-12-05.md` (citado como "catálogo"): achado que já está lá vem marcado `já catalogado: <título>`.
Limite: nenhum MCP aponta para o banco de produção `iecgydonctmabiijadsf`; existência de tabela/RPC foi conferida **só contra `supabase/migrations/`** — estado em produção NÃO VERIFICADO.
Decisão do dono (28/11/2026): Bitrix24 sai do ecossistema → itens Bitrix tratados como candidatos a descomissionamento, não a correção.

Método: grafo de imports resolvido por script (518 arquivos .ts/.tsx), grep de `.from/.rpc/functions.invoke` contra `CREATE TABLE/VIEW/FUNCTION` das migrations e pastas de `supabase/functions/`, extração de 200 alvos de navegação contra as `<Route>`, varredura de padrões (no-op, toast, Math.random, TODO, i18n).

---

## 1. Rotas, menu e RBAC

Verificado sem achado: 60 `.tsx` no topo de `src/pages`; as 54 páginas estão roteadas em `src/App.tsx` (as 6 restantes são subcomponentes/testes: `MetricsPage.panels`, `RiskRulesPage.dialogs`, `NotFound` via `*`, 3 testes). Nenhum item de menu aponta para rota inexistente. 200 alvos de `navigate()/to=/path:/href:` em src → todos existem como `<Route>`. Toda rota interna está sob `ProtectedRoute` com `requiredRole`.

- **[alta] [status: implementado_com_falha] Menu lateral mobile tem lista própria e esconde 12 telas** — evidência: `src/components/layout/MobileSidebar.tsx:42-140` declara um `menuCategories` local (não importa `sidebar-config.ts`). Faltam no mobile: `/contacts`, `/lalamove-operacoes`, `/external-data`, `/map-tools`, `/performance`, `/reports/advanced`, `/settings/lalamove`, `/settings/maps`, `/settings/messaging`, `/slo`, `/system-health-expanded`, `/telemetria` (diff com `sidebar-config.ts:33-125`). Montado em `AppLayout.tsx:6`. — falta: MobileSidebar consumir `buildVisibleCategories()` de `sidebar-config.ts:135`. — novo (relacionado a "Criar src/routes/route-config.ts como fonte única" UX-001 e "Menu mobile 'Mais' derivado da config" UX-007, que tratam da gaveta do bottom-nav, não deste menu)
- **[media] [status: implementado_com_falha] "Configurações" (/settings) aparece para viewer/operator, mas a rota exige manager** — evidência: rota `App.tsx:204` (`requiredRole="manager"`); entradas sem papel: `MobileBottomNav.tsx:84` (o `roleByPath` de `:46-54` só copia `item.requiredRole` e ignora o `requiredRole` da categoria `system`, por isso `/settings` fica sem papel), `useCommandPaletteSearch.ts:180`, `Sidebar.tsx:91` (dropdown do usuário), `AppLayout.tsx:92` (atalho `s`) e `AppLayout.tsx:136` (FAB). Viewer clica → `/unauthorized`. — falta: herdar papel da categoria em `roleByPath` e declarar `requiredRole:'manager'` nos demais. — novo
- **[media] [status: implementado_com_falha] FAB contextual e atalhos de teclado G+letra do layout sem filtro de papel** — evidência: `AppLayout.tsx:84-93` (mapa d/o/m/a/l/p/r/i/s) e `:128-178` (`allActions` → `fabActions`, sem `meetsRole`). Viewer recebe Pedidos/Motoristas/Aprovações/Alertas/Incidentes que a rota recusa. — falta: filtrar por `meetsRole` como Sidebar/Palette fazem. — novo
- **[baixa] [status: codigo_morto] "Mapa ao Vivo" duas vezes no menu (/map e /live-map)** — evidência: `sidebar-config.ts:48-49`; `/map` é só redirect (`App.tsx:191`); também `useCommandPaletteSearch.ts:158` e `AppLayout.tsx:89,135` usam o alias. — falta: tirar o item `/map` e apontar atalhos para `/live-map`. — novo (complementa "Alias de rota some da navegação" UX-019, que cita só /dashboard)
- **[baixa] [status: codigo_morto] "Dashboard (alias)" no menu** — evidência: `sidebar-config.ts:36`, `App.tsx:156`. — já catalogado: Alias de rota some da navegação (UX-019)
- **[baixa] [status: parcial] Páginas duplicadas (system-health × expanded, cache-status × cache-monitoring)** — evidência: `App.tsx:168-171`. — já catalogado: Unificar páginas duplicadas (FE-171)
- **[alta] [status: implementado_com_falha] Login não volta à rota de origem; `src/lib/authRedirect.ts` só é usado em teste** — evidência: `AppLayout.tsx:298`, `authRedirect.ts` importado só por `lib/__tests__/authRedirect.test.ts`. — já catalogado: Login respeita a rota de origem (state.from) em vez de cair sempre no painel (QA-286)

## 2. Botões e ações

Verificado sem achado: nenhum `href="#"`, nenhum `onClick={() => {}}` em UI montada, nenhum toast "em breve/em desenvolvimento/not implemented", nenhum handler só com `console.log` (logs passam por `utils/logger.ts`), todo `<form>` tem `onSubmit` real, único `disabled` fixo (`ContactsPage.tsx:276`) é intencional (telefone = chave).

- **[media] [status: nao_implementado] Botão "Contatar via WhatsApp" do fornecedor só mostra um toast** — evidência: `src/components/orders/OrderDetailModal.tsx:842` `onClick={() => toast.info(\`Contatando fornecedor: ...\`)}` — não abre WhatsApp nem chama edge (o padrão existe em `MapHUD.tsx:66-70` com `toWhatsAppUrl`). — falta: `openExternal(toWhatsAppUrl(order.supplier_contact, msg))`. Obs.: hoje o botão nunca aparece por causa do achado F1. — novo
- **[media] [status: implementado_com_falha] "Notificar fornecedores" em lote manda a mensagem de coleta para o telefone do cliente** — evidência: `src/components/dashboard/BatchActionsToolbar.tsx:41` `const phone = order.supplier_contact || order.customerPhone;` — como `supplier_contact` nunca é mapeado (F1), sempre usa `customerPhone`, com texto "o motorista ... está a caminho para a coleta". — falta: usar só contato do fornecedor e avisar quando faltar. — novo (o `confirm()` em loop da mesma função já catalogado: Desfazer em ações de lote (sem confirm em loop) FE-152)
- **[baixa] [status: implementado_com_falha] Link de rastreamento inventado `https://track.lalamove.com/<id>`** — evidência: `BatchActionsToolbar.tsx:62`. — já catalogado: Link de rastreamento pela fonte oficial (FE-076)
- **[baixa] [status: codigo_morto] SwipeableList com ações no-op e demo com nomes fictícios** — evidência: `src/components/ui/swipeable-list.tsx:162,172,185,195,208,218` (`onAction: () => {}`), `:265-266` ('João Silva', 'Maria Santos'); nenhum import de `SwipeableList`/`*Actions`/`SwipeableListDemo` fora do arquivo. — falta: remover. — novo

## 3. Dados falsos / enganosos na tela

- **[alta] [status: implementado_com_falha] Recursos "Guardian" do pedido nunca chegam à tela (campos descartados no mapeamento e dois nomes inexistentes)** — evidência: `src/hooks/useRecentOrders.ts:60-86` (`mapOrder`) não copia `supplier_contact`, `auto_notify_supplier`, `stalled_threshold_minutes`, `route_deviation_threshold_minutes`; e `src/types/index.ts:26-27` declara `pod_required`/`pod_url`, que não existem em nenhuma migration nem em `integrations/supabase/types.ts` (o banco usa `requires_pod`/`pod_received`, ver `supabase/functions/lalamove-api/index.ts:835`, `check-driver-alerts/index.ts:290`). Consumidores mortos: `OrdersTable.tsx:48-60` (badges "Motorista Parado", "Desvio de Rota", "Falta POD" nunca aparecem), `OrderDetailModal.tsx:800-846` (card "Monitoramento de Parada" sempre "15 min · Notificação manual configurada" mesmo com notificação automática ligada; bloco POD e botão do fornecedor nunca aparecem), `BatchActionsToolbar.tsx:41`. O formulário grava os campos (`NewOrderDialog.tsx:461-464`). — falta: mapear os campos em `mapOrder` e trocar `pod_required/pod_url` por `requires_pod/pod_received`. — novo (a semântica do limiar é outro item, já catalogado: Guardian/OrdersTable tratam o limiar configurado como desvio medido QA-125)
- **[alta] [status: implementado_com_falha] Tendências fixas nos cards de Motoristas (+5,2%, +12,5%, −8,3%, −15,2%)** — evidência: `src/pages/drivers/DriverStatsCards.tsx:10-15` (constantes `trend`) renderizadas em `:46,:50` via `TrendIndicator`. Todo operador vê a mesma variação, sempre. — falta: calcular contra período anterior ou remover o indicador. — novo
- **[media] [status: implementado_com_falha] "Probabilidade" dos alertas preditivos é fórmula inventada** — evidência: `src/hooks/usePredictiveAnalysis.ts:83` (`65 + driversAtRisk*5`), `:97` (`100 - onTimeRate + 10`), `:110` (`50 + pendingApprovals*3`), `:85` ("Próximas 24h" fixo); exibido no Dashboard (`DashboardRedesigned.tsx:425` → `PredictiveAlerts.tsx:43`). — falta: rotular como heurística/nível, sem "%" de probabilidade. — novo
- **[media] [status: implementado_com_falha] HUD do mapa com clima fixo e narrativa "Guardian AI" que afirma ações inexistentes** — evidência: `src/components/map/MapHUD.tsx:51` `temperature = 24` → `:99` "24°C ENSOLARADO"; `:209-214` "Relatório Guardian AI: ... Alerta enviado ao centro de comando" / "Protocolo de monitoramento intensivo ativado" (nenhuma chamada); `:169` "Protocolo de segurança ativado"; `:50` `signalStrength` aleatório calculado e não exibido. — falta: remover clima e textos que prometem ação. — novo (bateria/sinal aleatórios do mesmo componente já catalogado: Remover dados simulados / trechos 'MVP/simulated' da produção FE-142)
- **[alta] [status: implementado_com_falha] Math.random em métricas de tela** — evidência: `MapHUD.tsx:48,50`, `DashboardHeroSection.tsx:28-50` (sparkline **e** a % de tendência derivada dela em `calculateTrend`), `DriverProfileModal.tsx:42-43`. — já catalogado: Remover dados simulados / trechos 'MVP/simulated' da produção (FE-142)
- **[baixa] [status: implementado_com_falha] Analytics: tendência e variação fixas em 2 linhas da tabela de performance** — evidência: `src/hooks/useAnalyticsData.ts:138` (`trend: 'down'` fixo para tempo médio, mesmo quando piora) e `:141` ("Total de motoristas" `change: 0, trend: 'up'` fixos). — falta: derivar do período anterior. — novo
- **[baixa] [status: implementado_com_falha] IDs ARIA com Math.random** — evidência: `ui/accessible-card.tsx:55,57`. — já catalogado: IDs ARIA estáveis (FE-118)
- Não é achado: nomes 'João Silva'/'Maria' em `pages/alert-configurations/AlertConfigCard.tsx:75,83` e `MessagingSettingsPage.tsx:94-95` são amostra de preview de template.

## 4. TODO / FIXME / XXX / HACK / @deprecated

Zero `TODO/FIXME/XXX/HACK` reais em src (o único match, `lib/statusPalette.ts:4`, é a palavra "TODO" em português). 57 `eslint-disable` (25 `react-hooks/set-state-in-effect`, 20 `react-hooks/purity`, 5 `exhaustive-deps`) — informativo.

- **[baixa] [status: codigo_morto] `@deprecated` envelope do proxy legado (`body`, `formatted`)** — evidência: `src/lib/lalamoveUapiPayload.ts:24,26`, `src/lib/uapi-proxy.ts:29,35`; nenhum leitor de `.body.data`/`.body.ret` em src. — falta: apagar os campos. — já catalogado: lalamove-gateway apontando para proxy externo inexistente (GW-1) — restos
- **[baixa] [status: implementado_com_falha] Comentário "Simulated real-time metrics"** — `MapHUD.tsx:46`. — já catalogado: FE-142
- **[baixa] [status: parcial] Comentário "In a real app ... For this MVP improvement"** — `BatchActionsToolbar.tsx:38-39`. — já catalogado: Desfazer em ações de lote (sem confirm em loop) (FE-152)

## 5. Órfãos e código morto

### 5.1 Arquivos sem nenhum import (5)
- **[baixa] [status: codigo_morto] `ui/chart.tsx`, `ui/hero-metric.tsx` (+ `ui/fab-variants.tsx` só re-exportado em `floating-action-button.tsx:9`, sem uso de ExtendedFAB/MiniFAB/SpeedDialFAB)** — já catalogado: Remover código morto (FE-170)
- **[baixa] [status: codigo_morto] `ui/icon-button.tsx`** — já catalogado: Componente IconButton com label obrigatório (FE-113)
- **[baixa] [status: codigo_morto] `hooks/useAchievementsSystem.tsx`** — já catalogado: Sistema de conquistas (gamificação) é código morto (DT-38)
- **[media] [status: codigo_morto] `lib/queryKeys.ts`** — já catalogado: Chaves de query centralizadas e invalidação pelas mutations (FE-078)

### 5.2 Arquivos usados só por testes (4)
- `hooks/useGeo.ts` (6 hooks: useGeoAutocomplete, useGeoPlaceDetails, useGeocode, useRoute, useMatrix, useStaticMap) — já catalogado: Hooks órfãos: triagem e wiring (P-16)
- `lib/authRedirect.ts` — já catalogado: QA-286
- `lib/lalamoveGuards.ts` (`shouldApplyStatusTransition` etc.) — já catalogado: Guarda de transição de status do pedido no banco (regra só na edge) (QA-127)
- **[baixa] [status: codigo_morto] `lib/lalamoveValidation.ts` testado, mas a tela usa uma cópia inline** — evidência: `validateScheduleAt` (`lalamoveValidation.ts:21-29`) é idêntica a `NewOrderDialog.tsx:269-278`; `validateSpecialRequests` (`:59`) também sem uso. Os testes cobrem a cópia, não o código em produção. — falta: NewOrderDialog importar a lib (ou apagar a lib). — novo

### 5.3 Hooks exportados nunca chamados (38 mortos de fato + 1 transitivo)
Contagem: 46 hooks sem consumidor fora do próprio arquivo; 8 deles são usados internamente (useOptimisticUpdate, useCacheNeedsRefresh*, useDeliveryMetricsCache, useHourlyMetricsCache, useDriverStatsCache, useDriver, useTilesProvider, useAllowedMapProviders) → **38 mortos**: useErrorHandler, useKeyboardShortcuts, usePullToRefresh, useOptimisticList, useInputMethod, useApprovalAchievements, useAutoRefreshCache (+useCacheNeedsRefresh transitivo), useCacheRefreshHistory, useTopDrivers, useMetricsComparison, useUpdateDriver, useDeleteErrorLog, useEvaluateDriverOnAssignment, useExternalRecord, useFuseSearchWithPreset, useGeoAutocomplete, useGeoPlaceDetails, useGeocode, useRoute, useMatrix, useStaticMap, useUpdateIncident, useAddJob, useCities, useQuote, useOrderGet, useDriverLocation, useOrderCreate, useOrderCancel, useV3Call, useLalamoveTest, useMapboxGeocode, useMapboxReverseGeocode, useRealtimeManager, useLiveMapRealtime, useUAPITest, useUAPIOrders, useUAPICall. Genericamente — já catalogado: Hooks órfãos: triagem e wiring (P-16). Destaques com funcionalidade inteira fora da UI:

- **[media] [status: codigo_morto] Cliente Lalamove paralelo (via lalamove-gateway) sem uso nos fluxos reais** — evidência: `src/hooks/useLalamove.ts:68,103,116,124,135,146,154,230` (useLalamoveTest, useCities, useQuote, useOrderGet, useDriverLocation, useOrderCreate, useOrderCancel, useV3Call) e `src/lib/lalamove-api.ts:189-207` (`test`, `quote`, `quotePost`, `orderCreate`, `orderGet`, `orderCancel`, `orderPriority`, `driverLocation`, `v3Call` — só chamados pelos hooks mortos ou por ninguém). Criação/cancelamento reais vão direto à edge `lalamove-api` (`NewOrderDialog.tsx:325,430`; `OrderDetailModal.tsx:119,158`). Também `useUAPI.ts:18,49,67`. — falta: apagar o caminho morto para não haver dois clientes divergentes. — novo (relacionado a "Dois useWalletBalance..." QA-208)
- **[media] [status: iniciado_abandonado] Preferências de notificação (horário de silêncio + tipos) sem tela, mas lidas pelo sistema** — evidência: componente `src/components/notifications/NotificationPreferences.tsx:297` nunca renderizado (só `isInQuietHours/isTypeEnabled` são importados, `useRealtimeSubscriptions.ts:18`); `usePushNotifications.ts:118,138` lê `notification_quiet_hours`/`notification_type_preferences`, que só esse componente grava (`NotificationPreferences.tsx:76,102`). Usuário não tem como configurar. — falta: montar o componente em `/preferences` (aba Notificações) ou remover a leitura. — novo
- **[baixa] [status: nao_implementado] Edição de incidente e de motorista sem UI** — evidência: `useIncidents.ts:317` `useUpdateIncident` e `useDrivers.ts:279` `useUpdateDriver` sem chamador; `IncidentsPage.tsx:48-50` só cria/resolve/apaga. — falta: decidir se edição é requisito; se não, apagar. — novo
- **[baixa] [status: codigo_morto] Avaliação automática na atribuição (front)** — `useEvaluateDriver.ts:96` `useEvaluateDriverOnAssignment` sem chamador. — já catalogado: Flag driver_auto_evaluation existe mas nenhum código a lê (DT-41)
- **[baixa] [status: codigo_morto] `useRealtimeManager` / `useLiveMapRealtime`** — `useRealtimeSubscriptions.ts:37,438`; LiveMapPage usa canal próprio. — já catalogado: Mapa ao vivo com uma única fonte de atualização (QA-229, FE-084)
- **[baixa] [status: codigo_morto] Auto-refresh de cache e histórico de refresh** — `useCacheViews.ts:78,195,211` sem chamador; CacheStatusPage só tem refresh manual. — já catalogado: P-16
- **[baixa] [status: codigo_morto] `setRiskZones` sem chamador** — `components/map/mapLayers.ts:238`. — já catalogado: Zonas de risco do mapa eram polígonos fixos no código (M-071) (QA-153)

### 5.4 Componentes/funções exportados nunca usados (fora de arquivos inteiros)
- **[baixa] [status: codigo_morto] `QuickActionsPanel` do Dashboard nunca renderizado** — evidência: `components/dashboard/DashboardQuickActions.tsx:23`, re-exportado em `DashboardHeroSection.tsx:22`, nenhum `<QuickActionsPanel`. — novo
- **[baixa] [status: codigo_morto] ~30 componentes de UI exportados sem consumidor** — evidência: `ui/micro-interactions.tsx` (StaggeredList :182, SuccessCheck :230, NumberTicker :279, RippleButton :311, TypingText :356, SkeletonShimmer :455), `ui/hover-preview.tsx` (EntityPreview :112, OrderPreview :176, DriverPreview :213), `ui/activity-timeline.tsx` (CompactTimeline, HorizontalTimeline), `ui/contextual-hints.tsx` (InlineHint, FeatureSpotlight), `ui/data-refresh-indicator.tsx` (LiveIndicator, SyncStatusBadge), `ui/accessible-card.tsx` (AccessibleCardList, AccessibleCardListItem), `pwa/OfflineIndicator.tsx` (OfflineStatusBadge, ConnectionQuality), `ui/page-loader.tsx` (InlineLoader), `ui/prediction-card.tsx` (InsightCard), `ui/search-help-tooltip.tsx` (SearchHelpBadges), `ui/highlight-match.tsx` (HighlightMatch), `ErrorBoundary.tsx` (withErrorBoundary), `ui/undo-toast.tsx` (undoableToast). — falta: rodar knip e apagar. — novo (FE-170 lista só arquivos inteiros)
- **[baixa] [status: codigo_morto] Funções de lib cobertas por teste e sem uso em produção** — evidência: `lib/lalamoveCatalog.ts` (isCityCode, isServiceAvailableInCity, getServiceDimensions, validateItemWeight :235), `lib/lalamoveErrors.ts` (resolveV3Error, resolveUapiRet), `lib/lalamoveReasons.ts` (isChangeDriverReason, isCancelOrderReason), `lib/uapiErrors.ts` (isUapiAuthFailure), `components/map/googleLayers.ts` (haversineM), `utils/alertSounds.ts` (isAudioEnabled), `lib/bitrix-config.ts` (setBitrixConfigured — Bitrix em saída), `types/driver.ts` (PRIORITY_COLORS, OUTCOME_LABELS, OUTCOME_COLORS, ApprovalRequest, ApprovalDecision, DriverStats…), `types/lalamove.ts` (13 tipos: LalamoveOrder, LalamoveQuotation, LalamoveDriver, LalamoveCity, Uapi*). — novo

## 6. Chamadas Supabase do front × banco/edges

Resultado: **nada que o front chama está ausente do repositório.** 55 tabelas/views via `.from()` → todas com `CREATE TABLE/VIEW/MATERIALIZED VIEW` em `supabase/migrations` (99 relações). 15 RPCs → todas com `CREATE FUNCTION` (103 funções). 16 edges via `functions.invoke` → todas com pasta em `supabase/functions/`. 17 ações do `lalamove-gateway` (`lalamove-api.ts`/`uapi-proxy.ts`) e as ações `action:` enviadas a `geo-gateway`/`bitrix24-sync`/`lalamove-uapi` → todas tratadas no código das edges. Colunas usadas em `.eq/.order/.in/...` e em `.select('...')` → todas presentes em `types.ts` ou nas migrations. Única divergência de nome de coluna: `pod_required`/`pod_url` no tipo `Order` (ver F1 na seção 3). Existência em PRODUÇÃO: NÃO VERIFICADO (sem MCP do banco oficial).

### Tabelas/views (.from)
- `active_tracking` → OrderDetailModal.tsx:534, useTrackingData.ts:126, useSLAMetrics.ts:56, LiveMapPage.tsx:104
- `alert_configurations` → useAlertSettings.ts:60, useAlertSettings.ts:129, useAlertSettings.ts:140, useAlertSettings.ts:150, useAlertConfigurations.ts:51, useAlertConfigurations.ts:72, useAlertConfigurations.ts:117, useAlertConfigurations.ts:128
- `alerts_sent` → useNotificationHistory.ts:136, useNotificationHistory.ts:217
- `alerts` → useDashboardStats.ts:51, useCommandPaletteSearch.ts:201, useSLAMetrics.ts:60, useActiveAlerts.ts:16, useActiveAlerts.ts:72, useActiveAlerts.ts:105, useActiveAlerts.ts:131, useSidebarCounts.ts:18, useAnalyticsData.ts:78, useAnalyticsData.ts:81
- `auth_logs` → useAuthLogs.ts:26
- `bitrix24_stage_mappings` → useBitrix24.ts:55, useBitrix24.ts:231
- `bitrix24_sync` → healthChecks.ts:115, useBitrix24.ts:67, useBitrix24.ts:81, useBitrix24.ts:196
- `blocked_ips` → useRateLimiting.ts:99, useRateLimiting.ts:148, useRateLimiting.ts:174
- `cache_status` → healthChecks.ts:91, useCacheViews.ts:50, useCacheViews.ts:84
- `contacts` → useContacts.ts:27, useContacts.ts:86, useContacts.ts:96, useContacts.ts:112, useContacts.ts:134, useContacts.ts:149
- `contract_version_usage_monthly` → useContractVersionUsageMonthly.ts:72
- `contract_version_usage` → useContractVersionUsage.ts:203
- `delivery_metrics_cache` → useCachedStats.ts:146
- `driver_approval_queue` → useDashboardStats.ts:45, useMetrics.ts:93, usePredictiveAnalysis.ts:34, useCommandPaletteSearch.ts:202, useSLAMetrics.ts:65, useApprovalActions.ts:28, useApprovalActions.ts:86, useApprovalActions.ts:138, useApprovalActions.ts:179, useSidebarCounts.ts:28, usePendingApprovals.ts:97, usePendingApprovals.ts:105, usePendingApprovals.ts:120, usePendingApprovals.ts:130, usePendingApprovals.ts:155, usePendingApprovals.ts:156, usePendingApprovals.ts:157, useAnalyticsData.ts:77, useAnalyticsData.ts:80
- `driver_evaluations` → EvaluationsPage.tsx:67
- `driver_incidents` → useMetrics.ts:145, usePredictiveAnalysis.ts:36, useDrivers.ts:54, useDrivers.ts:118, useSidebarCounts.ts:37, useIncidents.ts:52, useIncidents.ts:103, useIncidents.ts:104, useIncidents.ts:105, useIncidents.ts:106, useIncidents.ts:125, useIncidents.ts:154, useIncidents.ts:193, useIncidents.ts:213, useIncidents.ts:219, useIncidents.ts:236, useReportData.ts:87
- `driver_stats_cache` → useCachedStats.ts:98, useCachedStats.ts:236
- `drivers` → useDashboardStats.ts:57, healthChecks.ts:34, healthChecks.ts:82, useMetrics.ts:51, useMetrics.ts:126, usePredictiveAnalysis.ts:33, useCommandPaletteSearch.ts:200, useDrivers.ts:38, useDrivers.ts:105, useDrivers.ts:165, useDrivers.ts:177, useDrivers.ts:191, useDrivers.ts:203, useDrivers.ts:217, useDrivers.ts:230, useDrivers.ts:241, useDeliveryMetrics.ts:150, useApprovalActions.ts:54, useApprovalActions.ts:104, useApprovalActions.ts:127, useApprovalActions.ts:146, useApprovalActions.ts:168, useApprovalActions.ts:185, useApprovalActions.ts:208, useApprovalActions.ts:240, useSystemHealth.ts:20, useAnalyticsData.ts:38, useAnalyticsData.ts:75, EvaluationsPage.tsx:88, useReportData.ts:82
- `feature_flags` → useFeatureFlags.ts:18
- `geo_blocks` → GeoBlockingPage.tsx:99, GeoBlockingPage.tsx:116, GeoBlockingPage.tsx:124, GeoBlockingPage.tsx:131, GeoBlockingPage.tsx:157
- `geo_budget` → useGeoAdmin.ts:91, useGeoAdmin.ts:298
- `geo_defaults` → useGeoAdmin.ts:147, useGeoAdmin.ts:161
- `geo_price_list` → useGeoAdmin.ts:117
- `geo_settings` → useGeoAdmin.ts:269, useMapProviderPolicy.ts:28
- `geo_usage_month` → useGeoAdmin.ts:176
- `hourly_metrics_cache` → useCachedStats.ts:192
- `ip_whitelist` → useRateLimiting.ts:113, useRateLimiting.ts:201, useRateLimiting.ts:226, useRateLimiting.ts:245, IPWhitelistPage.tsx:48, IPWhitelistPage.tsx:56, IPWhitelistPage.tsx:65, IPWhitelistPage.tsx:74
- `job_queue` → useJobQueue.ts:56, useJobQueue.ts:73, useJobQueue.ts:80, useJobQueue.ts:133, useJobQueue.ts:178
- `lalamove_orders` → OrderDetailModal.tsx:529, useDashboardStats.ts:26, useDashboardStats.ts:32, useDashboardStats.ts:38, useDashboardStats.ts:63, healthChecks.ts:81, useGeoSearch.ts:99, useGeoSearch.ts:228, useDeliveryHeatmapData.ts:26, usePredictiveAnalysis.ts:35, useBitrix24.ts:87, useBitrix24.ts:188, useCommandPaletteSearch.ts:199, useAdvancedReports.ts:188, useSLAMetrics.ts:52, useDeliveryMetrics.ts:51, useDeliveryMetrics.ts:67, useDeliveryMetrics.ts:163, useDeliveryMetrics.ts:259, useDeliveryMetrics.ts:283, useRecentOrders.ts:30, useRecentOrders.ts:114, useRecentOrders.ts:146, useAnalyticsData.ts:58, useAnalyticsData.ts:74, useAnalyticsData.ts:79, useReportData.ts:75
- `lalamove_rate_limits` → useLalamoveQuota.ts:66, useLalamoveQuota.ts:70, useLalamoveQuota.ts:76, useLalamoveQuota.ts:98
- `lalamove_status_history` → StatusTimeline.tsx:45
- `lalamove_stops` → OrderDetailModal.tsx:508
- `map_settings_overrides` → useMapSettings.ts:83, useMapSettings.ts:118
- `message_templates` → useMessaging.ts:170, useMessaging.ts:195, useMessaging.ts:206, useMessaging.ts:224
- `messaging_settings` → useMessaging.ts:53, useMessaging.ts:82
- `messaging_usage` → useMessaging.ts:106
- `notification_messages` → useMessaging.ts:307, useNotificationHistory.ts:107, useNotificationHistory.ts:216
- `notification_optouts` → useMessaging.ts:242, useMessaging.ts:266, useMessaging.ts:284
- `notification_routes` → useMessaging.ts:127, useMessaging.ts:152
- `order_geo_events` → OrderGeoEvents.tsx:71, useNotificationHistory.ts:280
- `password_reset_requests` → usePasswordResetActions.ts:32, usePasswordResetActions.ts:66, PasswordResetApprovalsPage.tsx:42, PasswordResetApprovalsPage.tsx:60, PasswordResetApprovalsPage.tsx:61, PasswordResetApprovalsPage.tsx:62
- `permissions` → usePermissions.ts:84
- `query_telemetry` → useGeoAdmin.ts:240, useSLOMetrics.ts:194
- `rate_limit_logs` → useRateLimiting.ts:20, useRateLimiting.ts:25
- `region_cache` → useRegionResolver.ts:73, useRegionResolver.ts:99
- `report_presets` → useReportPresets.ts:72, useReportPresets.ts:132, useReportPresets.ts:162
- `risk_rules` → useRiskRules.ts:34, useRiskRules.ts:48, useRiskRules.ts:74, useRiskRules.ts:86
- `role_permissions` → usePermissions.ts:98, PermissionsPage.tsx:121, PermissionsPage.tsx:122
- `runtime_error_logs` → useSLOMetrics.ts:200
- `tracking_events` → useTrackingTrails.ts:37, useTrackingHistory.ts:36
- `user_devices` → useUserDevices.ts:29, useUserDevices.ts:45, useUserDevices.ts:64, useUserDevices.ts:83
- `user_passkeys` → useWebAuthn.ts:58, useWebAuthn.ts:173, useWebAuthn.ts:293, useWebAuthn.ts:313
- `user_roles` → useRole.ts:55, useRole.ts:122, usePermissions.ts:47, usePermissions.ts:134, usePermissions.ts:162
- `webauthn_challenges` → useWebAuthn.ts:96, useWebAuthn.ts:189
- `webhook_events` → WebhookSecurityPanel.tsx:36, healthChecks.ts:114, useWebhookEvents.ts:41, useWebhookEvents.ts:82, useWebhookEvents.ts:112, useWebhookEvents.ts:125, useWebhookEvents.ts:137, useWebhookEvents.ts:146, useSLOMetrics.ts:205, useWebhookSecurityMetrics.ts:31

### RPCs (.rpc)
- `acknowledge_alert` → useActiveAlerts.ts:152
- `admin_assign_user_role` → useRole.ts:84
- `admin_list_user_roles` → useRole.ts:30
- `admin_revoke_user_role` → useRole.ts:95
- `check_login_lockout_v2` → useLoginLockout.ts:21
- `clear_login_attempts` → useLoginLockout.ts:77
- `geo_budget_status` → useGeoAdmin.ts:103
- `get_cron_jobs_health` → useCronJobsHealth.ts:25
- `get_http_cron_health` → useCronJobsHealth.ts:61
- `get_user_permissions` → usePermissions.ts:69
- `mark_job_failed` → useJobQueue.ts:206
- `messaging_month_cost_cents` → useMessaging.ts:104
- `record_failed_login_v2` → useLoginLockout.ts:49
- `refresh_cache_view` → useCacheViews.ts:151
- `get_contract_v1_sunset_readiness` → useContractV1SunsetReadiness.ts:57 (chamada multilinha)

### Edges (functions.invoke)
- `bitrix24-process-queue` → Bitrix24Page.tsx:25
- `bitrix24-sync` → useBitrix24.ts:43, useBitrix24.ts:110, useBitrix24.ts:152, useBitrix24.ts:165
- `check-external-api` → healthChecks.ts:139, useGeoAdmin.ts:340
- `evaluate-driver` → useEvaluateDriver.ts:53, useIncidents.ts:265
- `external-companies` → useExternalData.ts:49, useExternalData.ts:71, useExternalData.ts:86, useExternalData.ts:102
- `geo-gateway` → useGeoSearch.ts:162, useGeoSearch.ts:181, useGeoAdmin.ts:70, useRegionResolver.ts:191, geo-gateway.ts:64, geo-gateway.ts:72
- `get-mapbox-token` → useMapboxToken.ts:29, healthChecks.ts:49, useSystemHealth.ts:33
- `lalamove-api` → NewOrderDialog.tsx:325, NewOrderDialog.tsx:430, FetchOrderDialog.tsx:29, OrderDetailModal.tsx:119, OrderDetailModal.tsx:158, OrderDetailModal.tsx:176, ImportCSVDialog.tsx:120
- `lalamove-gateway` → lalamove-api.ts:68
- `lalamove-uapi` → useLalamoveUapi.ts:66, lalamove-api.ts:174
- `new-device-alert` → useDeviceDetection.ts:79
- `passkey-login` → useWebAuthn.ts:247
- `route-analyzer` → AIRouteChatbot.tsx:67
- `send-notification` → OrderGeoEvents.tsx:87
- `simulate-driver-movement` → LiveMapPage.tsx:127
- `test-notification` → useTestNotification.ts:15, useMessaging.ts:335
- (helpers) `lalamove-gateway` também via `lib/lalamove-api.ts:68`; `lalamove-uapi` via `lib/lalamove-api.ts:149,174`; `geo-gateway` via `lib/geo-gateway.ts:64,72`; `passkey-login` via `useWebAuthn.ts:223` (multilinha)

## 7. Estados de loading / erro / vazio (amostra)

OK na amostra (loading + erro com retry + vazio): OrdersPage (`:166`, `:314`), DriversPage (`:146-160`, `:235`), ApprovalsPage (`:127`, DataErrorBanner), AlertsPage (`:315-318`), IncidentsPage (`:77-78`), MetricsPage (`:89`, "Sem dados" `:303,:357`), AnalyticsDashboardPage (`:77`), DashboardRedesigned (toast de KPIs `:84`).

- **[media] [status: implementado_com_falha] Relatórios engolem erro e mostram zeros** — evidência: `src/pages/reports/useReportData.ts:173-175` só faz `logger.error`, sem estado de erro; `ReportsPage.tsx:27` nem recebe erro e `:99` renderiza `ReportStatsCards` com o que houver. Falha de rede/RLS vira "0 entregas" sem aviso nem "tentar novamente". — falta: expor `error` e usar `QueryState`. — novo
- **[media] [status: implementado_com_falha] Central de Segurança sem loading/erro e com score do usuário logado, não do sistema** — evidência: `src/pages/SecurityDashboardPage.tsx:22-27` (6 hooks, nenhum `isLoading/isError` lido) e `:29-41` (score soma MFA/passkey **do admin que está olhando**, `blockedRequests === 0`, etc.). Durante o carregamento o score aparece baixo; se um hook falha, conta como "sem atividade". — falta: estados por hook e score sobre dados do sistema (ex.: % de admins com MFA). — novo
- **[baixa] [status: implementado_com_falha] "Tentar novamente" em Métricas de Entrega só refaz 1 de 3 consultas** — evidência: `src/pages/DeliveryMetricsPage.tsx:38-43` (`isError` de 3 queries, `onRetry={refetch1}`). — falta: refazer as três. — novo
- **[baixa] [status: parcial] Saúde do Sistema com loading cru** — evidência: `src/pages/SystemHealthPage.tsx:18` `return <div>Carregando...</div>` (demais páginas usam Skeleton/PageLoader); `useSLOMetrics('24h')` (`:12`) sem estado de erro. — novo
- **[baixa] [status: parcial] Mapa de calor sem estado vazio** — evidência: `src/pages/HeatmapPage.tsx:42-46` só adiciona camadas quando há pontos; sem mensagem "nenhuma entrega no período". — novo
- **[media] [status: parcial] Performance Dashboard só com métricas locais** — já catalogado: Web Vitals reportados (FE-100)

## 8. i18n

- **[baixa] [status: implementado_com_falha] 47 chaves usadas em `t()` não existem em nenhum locale** — evidência: script de comparação (63 chaves usadas × `src/i18n/locales/{pt-BR,en,es}.json`): faltam nas 3 línguas `analytics.title`, `analytics.subtitle` (`AnalyticsDashboardPage.tsx`), `common.reset`, `search.advancedOperators/examples/tip` (`ui/search-help-tooltip.tsx`), e 41 `settings.*` de `src/pages/UserPreferencesPage.tsx` (ex.: `settings.enableSounds` :207, `settings.criticalOnly` :250, `settings.reducedMotion` :316). Em EN/ES a tela cai no texto default em português. `npm run lint:i18n` passa porque só confere paridade entre os 3 arquivos. — falta: adicionar as chaves ou, seguindo a D8 (só pt-BR), tirar EN/ES do seletor. — novo (relacionado a i18n por idioma sob demanda (D8) FE-096 e Acessibilidade e i18n — guardas fora do CI GM-082)
- Cobertura: só 9 arquivos usam `useTranslation` (`UserPreferencesPage`, `AnalyticsDashboardPage`, `ErrorMonitoringPage`, `MapHUD`, `LiveMap`, `MapSearchPanel`, `MapHistoryPanel`, `language-selector`, `search-help-tooltip`); o resto é PT hardcoded. — já catalogado: i18n por idioma sob demanda (D8) (FE-096)

## 9. Outros

- **[baixa] [status: implementado_com_falha] Desafio WebAuthn de registro é gravado e apagado sem ser verificado** — evidência: `src/hooks/useWebAuthn.ts:89-101` insere `webauthn_challenges`, `:171-190` insere `user_passkeys` com a chave pública vinda do próprio navegador (`attestation: 'none'`) e apaga o desafio sem conferir `clientDataJSON`. O login (`passkey-login`, `verifyAssertion`) verifica assinatura, então o risco é baixo; o passo de desafio no registro é decorativo. — falta: verificar o registro numa edge ou remover a tabela de desafio do fluxo de registro. — novo

---

## Contagens

Itens formais (`- **[sev] [status]**`) = 44; mais 4 bullets informativos já catalogados (useGeo, authRedirect, lalamoveGuards em 5.2; cobertura i18n em 8).
| Seção | Itens | Novos | Já catalogados |
|---|---|---|---|
| 1 Rotas/menu/RBAC | 7 | 4 | 3 |
| 2 Botões/ações | 4 | 3 | 1 |
| 3 Dados falsos | 7 | 5 | 2 |
| 4 TODO/@deprecated | 3 | 0 | 3 |
| 5 Órfãos/código morto | 15 (+3 inf.) | 7 | 8 (+3) |
| 6 Chamadas inexistentes | 0 | 0 | 0 |
| 7 Estados | 6 | 5 | 1 |
| 8 i18n | 1 (+1 inf.) | 1 | 0 (+1) |
| 9 Outros | 1 | 1 | 0 |
| **Total** | **44 (+4)** | **26** | **18 (+4)** |

Por status (44): implementado_com_falha 19 · codigo_morto 17 · parcial 5 · nao_implementado 2 · iniciado_abandonado 1.
Novos por status (26): implementado_com_falha 14 · codigo_morto 7 · nao_implementado 2 · parcial 2 · iniciado_abandonado 1.
Novos por severidade: alta 3 · media 10 · baixa 13.

Inventário bruto: 5 arquivos sem import · 4 arquivos só usados em teste · 38 hooks mortos (46 sem consumidor externo, 8 usados internamente) · ~30 componentes UI exportados sem uso · ~25 funções/tipos de lib sem uso fora de teste · 55 tabelas, 15 RPCs, 16 edges chamadas (0 ausentes) · 47 chaves i18n ausentes · 0 TODO reais · 57 eslint-disable.
