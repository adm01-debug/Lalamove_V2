# Auditoria F — Fluxos de negócio ponta a ponta (Lalamove V2)

Data: 05/12/2026 · Commit lido: `9de05fa` (main local em /home/user/Lalamove_V2) · Modo: SOMENTE LEITURA (sem banco de produção).
Toda afirmação sobre produção que não esteja em arquivo é "NÃO VERIFICADO"; quando cito número de produção, ele vem de
`docs/auditorias/PENDENCIAS_DOCS_X_REALIDADE_2026-12-05.md` (doc "PENDÊNCIAS" abaixo), não de consulta minha.

Nota: o pedido relayado ("aumente o contexto para 1 milhão") não é algo que o agente consiga alterar; foi executada a etapa de auditoria atribuída.

## Resumo executivo

| # | Elo quebrado | Fluxo | Sev. | Status | Já catalogado? |
|---|---|---|---|---|---|
| 1 | Mapa ao vivo/geo sem fonte real de posição do motorista | 2 | alta | implementado_com_falha | não |
| 2 | Pontualidade/SLA sem prazo: `estimated_delivery`/`scheduled_at`/`delay_minutes` nunca escritos; relatório exporta 0% | 6 | alta | nao_implementado | não |
| 3 | Decisão da fila de aprovação não tem efeito no pedido nem na Lalamove | 3 | alta | nao_implementado | não |
| 4 | Cancelamento pelo operador não avisa o motorista nem gera alerta | 1/2 | alta | implementado_com_falha | não |
| 5 | Erro `ORDER_NOT_PERSISTED` (pedido pago sem linha local) nunca chega ao operador | 1 | alta | implementado_com_falha | não (relacionado a "order: revalidar cotação…") |
| 6 | Reconciliação `lalamove_sync`/`pod_fetch` sem produtor | 2 | alta | codigo_morto | sim |
| 7 | Webhook lê envelope `evaluation` que a edge não devolve | 3 | media | implementado_com_falha | não |
| 8 | Alertas gravados direto em `alerts` (bloqueio, aprovação, endereço) sem despacho | 3/4 | media | parcial | não |
| 9 | Incidente → reavaliação sem `orderId` descarta "aprovação manual" | 4 | media | implementado_com_falha | não |
| 10 | Regras de risco sobre colunas que nenhum produtor escreve | 4 | media | parcial | não |
| 11 | `scheduled_at` não persistido → lembrete M11 nunca dispara | 1/4 | media | implementado_com_falha | não |
| 12 | Sync/import não grava `actual_delivery` nem roda efeitos | 2/6 | media | parcial | não |
| 13 | POD/POP só pelo webhook; fetch/sync não gravam | 2 | media | parcial | sim |
| 14 | Edição de pedido: ação `edit-order` sem tela | 1 | media | iniciado_abandonado | não |
| 15 | Trocar motorista/bônus visíveis ao operator, edge exige manager | 1 | baixa | implementado_com_falha | não (UUID: sim) |
| 16 | Canais de notificação sem secrets em produção | 4 | critica | parcial | sim |
| 17 | Escalonamento: função viva sem janela de 24h/destinatário | 4 | alta | implementado_com_falha | sim |
| 18 | `lalamove_status` nunca escrito (listas do geo) | 2 | alta | implementado_com_falha | sim |
| 19 | Lockout de login só no cliente | 5 | alta | implementado_com_falha | sim |
| 20 | Fila de aprovação de reset de senha sem produtor; "esqueci a senha" contorna | 5 | media | parcial | sim |
| 21 | Pedidos criados por n8n/Bitrix24 nunca entram em `lalamove_orders`; F03/F04 órfãos | 1/2 | media | candidato_descomissionamento | sim |
| 22 | Sincronização de status para Bitrix24 (fila sem drenagem, status "NEW", canal de tarefa) | 2/4 | media | candidato_descomissionamento | sim |

---

## Fluxo 1 — Cotação → criação de pedido → cancelamento/edição

Cadeia real: `NewOrderDialog` (src/components/orders/NewOrderDialog.tsx) → `supabase.functions.invoke('lalamove-api', {action:'quotation'})` (:325) →
edge `lalamove-api` `case 'quotation'` (supabase/functions/lalamove-api/index.ts:770) → Lalamove `POST /v3/quotations` →
`{action:'order'}` (NewOrderDialog.tsx:430) → `case 'order'` (index.ts:799) → `insert lalamove_orders` (:817) → `persistOrderCoordinates` → `lalamove_stops` (coordinates.ts:130-133).
Cancelamento: `OrderDetailModal` (src/components/orders/OrderDetailModal.tsx:156-171) → `case 'cancel'` (index.ts:1000) → update `status='CANCELLED'` (:1044-1054).

Os hooks `useQuote`, `useOrderCreate`, `useOrderCancel`, `useOrderGet`, `useDriverLocation`, `useV3Call` (src/hooks/useLalamove.ts:118-160, 229-235) não têm nenhum consumidor (grep em src/ fora do próprio arquivo = 0): a tela usa `functions.invoke` direto. Código morto de baixo risco.

### 5. `ORDER_NOT_PERSISTED` nunca chega ao operador (alta)
- Edge devolve o caso crítico (pedido cobrado na Lalamove, INSERT local falhou) com **HTTP 500**: lalamove-api/index.ts:856-866.
- `functions.invoke` do supabase-js, em resposta não-2xx, devolve `data: null` e `error: FunctionsHttpError` (node_modules/@supabase/functions-js/dist/main/FunctionsClient.js:273-274 e :302-308).
- O front testa `response?.code === 'ORDER_NOT_PERSISTED'` sobre `data` (NewOrderDialog.tsx:484) — sempre `undefined` nesse caso — e cai em `if (fnError) throw new Error(fnError.message)` (:491), cuja mensagem é a genérica "Edge Function returned a non-2xx status code". O ramo de `parseOrderError` para "foi criado e cobrado" (src/lib/orderErrors.ts:45-52) nunca é alcançado.
- Mesmo defeito na cotação (:354): o erro 422 da Lalamove (ERR_* com o campo) vira mensagem genérica, e `parseOrderError` não acha `ERR_*`. Existe helper que lê o corpo (`src/lib/edge-error.ts:23-45`, `parseEdgeError`), mas NewOrderDialog não o usa.
- Cancelamento: sucesso parcial com `warning`/`db_sync:false` (lalamove-api/index.ts:1078-1082) é ignorado; o modal mostra "Pedido cancelado com sucesso" (OrderDetailModal.tsx:164).
- Efeito: operador não recebe o ID do pedido pago e órfão; pode recriar o pedido (cobrança dupla).
- Relacionado (não idêntico): PENDÊNCIAS "order: revalidar cotação, gravar spa_id, alerta CRITICAL na falha do INSERT" (só fala do alerta).

### 4. Cancelamento pelo operador não avisa o motorista nem gera alerta (alta)
- `case 'cancel'` grava `status='CANCELLED'` direto (lalamove-api/index.ts:1044-1054) e não chama nenhum efeito: não insere `lalamove_status_history`, não chama `send-notification`, não chama `notifyDriver`.
- Os efeitos de cancelamento vivem só no webhook: `efeitoCancelled` (lalamove-webhook/index.ts:509-526: alerta `ORDER_CANCELLED` + aviso M8 ao motorista), disparado apenas quando `applied` (:783, :822).
- Quando a Lalamove manda depois o `ORDER_STATUS_CHANGED CANCELED`, `decideTransition` recusa por `terminal` (supabase/functions/_shared/orderStatus.ts:85) → `applied=false` → `efeitoCancelled` não roda.
- Efeito: em cancelamento iniciado pelo painel, o motorista não recebe o aviso "não siga para a coleta" e a operação não recebe alerta. Não catalogado.

### 14. Edição de pedido sem tela (media, iniciado_abandonado)
- Edge tem `case 'edit-order'` (lalamove-api/index.ts:984-998) e schema (`_shared/schemas.ts:927`); o webhook trata `ORDER_EDITED` (lalamove-webhook/index.ts:1113).
- No front só existe o veredito `evaluateOrderOperation('edit', …)` usado para exibir "Editar: <motivo>" (OrderDetailModal.tsx:202, :219-221). Não há botão, formulário nem chamada a `edit-order` (grep `'edit-order'` em src/ = 0).

### 15. Trocar motorista/bônus para operator (baixa)
- `/orders` aceita `operator` (src/App.tsx:178); os botões aparecem por status (OrderDetailModal.tsx:199-206).
- A edge exige `manager` para `change-driver` e `priority-fee` (lalamove-api/index.ts:742-743) → operator recebe 403 com a mensagem genérica (mesmo defeito do item 5).
- O `driverId` enviado é o UUID local (`order.driverId`) — já catalogado em PENDÊNCIAS "driverId local (UUID) enviado à Lalamove e à UAPI como driverId/driver_fid".

### 11. `scheduled_at` não persistido (media)
- O formulário manda `scheduleAt` só na cotação (NewOrderDialog.tsx:339); o INSERT do pedido (lalamove-api/index.ts:817-847) não grava `scheduled_at`, e nenhum código em supabase/functions escreve `scheduled_at` (grep `scheduled_at:` só acha leitura em job-worker/index.ts:856).
- Consumidores que ficam sem dado: lembrete M11 30 min antes (`_shared/messaging/auto-notices.ts:79-87` filtra por `scheduled_at`), pontualidade (src/lib/onTimeRate.ts `prazoDe`).

---

## Fluxo 2 — Webhook → status → rastreamento/mapa → POP/POD → encerramento

Cadeia real: Lalamove → `llm-wh` (proxy, supabase/functions/llm-wh/index.ts:73) → `lalamove-webhook` → normalização v3 (normalize.ts) →
`webhook_events` → `applyOrderStatusUpdate` (orderStatusUpdate.ts) → `lalamove_orders`/`lalamove_status_history` → `end_order_tracking` nos terminais (orderStatusUpdate.ts:~108).
Mapa: `LiveMapPage` lê `active_tracking` com `tracking_status='ACTIVE'` (src/pages/LiveMapPage.tsx:103-110); motor geo = trigger `geo_evaluate_tracking` em `active_tracking` (migrations 20261122130100_geo_foundation.sql:529-530; 20261128230000).

### 1. Mapa ao vivo / motor geo sem fonte real de posição (alta)
- Os únicos escritores de `active_tracking`/`driver_locations`/`tracking_events` em produção são: o case `DRIVER_LOCATION_UPDATED` do webhook (lalamove-webhook/index.ts:828-890) e `simulate-driver-movement` (bloqueada fora de dev: simulate-driver-movement/index.ts:67-71). Nenhuma migration insere em `active_tracking` (grep).
- `DRIVER_LOCATION_UPDATED` não é evento da API v3: a normalização cita os eventos do deck oficial (normalize.ts:3-10) e a tabela de eventos v3 do próprio repo (docs/ANALISE_EXAUSTIVA_E_PLANO_INTEGRACAO_2026-11-21.md:191-202) lista ORDER_STATUS_CHANGED, DRIVER_ASSIGNED, ORDER_AMOUNT_CHANGED, ORDER_REPLACED, ORDER_EDITED, WALLET_BALANCE_CHANGED, POD/POP/DELIVERY_CODE e ORDER_CREATED — sem evento de localização.
- Não há poller: `getDriver` (`GET /v3/orders/{id}/drivers/{driverId}`, lalamove-api/index.ts:435-437) só é usado para cadastrar nome/telefone/placa em `syncOrderToDatabase` (:488-512); coordenadas da resposta são descartadas. O hook `useDriverLocation` não tem consumidor.
- Dependentes que ficam sem entrada: mapa ao vivo, `route_plan`/`eta_refresh` (job-worker/index.ts:584-590, :1030), `check-driver-alerts` (parado/desvio, index.ts:131-152), avisos de aproximação/chegada (trigger geo), métricas de motoristas parados/fora de rota (src/hooks/useSLAMetrics.ts:56-57).
- Coerente com PENDÊNCIAS (MB-093): "Todos os active_tracking estão 'ended'" e "não há pedido real desde 27/08". Se a Lalamove manda algum evento de localização fora do deck: NÃO VERIFICADO (sem acesso a `webhook_events` de produção).

### 18. `lalamove_status` nunca escrito (alta) — já catalogado
- O webhook passa `lalamove_status` só em `metadata` do histórico (lalamove-webhook/index.ts:775-779 → orderStatusUpdate.ts grava em `lalamove_status_history.metadata`). A coluna de `lalamove_orders` não recebe valor; listas do `geo_evaluate_tracking` dependem dela. PENDÊNCIAS: "Vocabulário único de status geo/CRM: lalamove_status nunca escrito e Bitrix24 sempre em 'NEW'".

### 6. Reconciliação `lalamove_sync`/`pod_fetch` sem produtor (alta) — já catalogado
- Handlers existem (job-worker/index.ts:247-258 e :267-308, despachados em :1219-1226), o CHECK de `job_queue.type` aceita os tipos (migration 20261122120200_job_queue_system.sql:19), mas nenhum `add_job('lalamove_sync'|'pod_fetch', …)` existe no repo (grep `add_job(` em migrations/src/functions só acha `notification` e os jobs geo) e nenhum `cron.schedule` agenda sync de pedidos.
- Efeito: evento de webhook perdido (ex.: 409 de replay, 5 min — lalamove-webhook/index.ts:351-380) nunca é reconciliado. PENDÊNCIAS: "Cron lalamove-sync-active (reconciliação a cada 10 min)".

### 13. POD/POP só pelo webhook (media) — já catalogado
- `pod_fetch` apenas chama `fetch-order` e lê `lalamove_stops` (job-worker/index.ts:262-308) — o comentário do próprio job admite que a gravação é do webhook. `syncOrderToDatabase`/`upsertOrderToDatabase` não gravam `stops[].POD` (grep `pod_` em lalamove-api = 0).
- `stop_id` nunca é preenchido na criação (coordinates.ts:108-126 grava `place_id: 'lalamove:<stopId>'`, não `stop_id`), então o fallback por `stop_id` do webhook (lalamove-webhook/index.ts:444-459) não acha a parada.
- `check-driver-alerts` alerta POD pendente com base em `pod_received` (index.ts:292-300), que só o webhook escreve (lalamove-webhook/index.ts:946).
- PENDÊNCIAS: "fetch-order/sync persistindo POD/POP" e "Prova de entrega sem stopIndex sobrescreve todas as paradas do pedido (M-118)".

### 12. Sync/import não grava `actual_delivery` nem roda efeitos (media)
- `actual_delivery` só é gravado em `applyOrderStatusUpdate` (orderStatusUpdate.ts:87). `syncOrderToDatabase` (lalamove-api/index.ts:463-530) troca o status sem `decideTransition`, sem `actual_delivery`, sem incrementar `drivers.completed_deliveries` (efeito só no webhook, lalamove-webhook/index.ts:487-504) e sem avisos.
- Efeito: pedido concluído que chega por `fetch-order`/`fetch-orders-bulk` (ImportCSVDialog) ou `sync` fica fora de duração média, horário de entrega e pontualidade, e não conta para o motorista. Relacionado (guarda de transição): PENDÊNCIAS "Guarda de transição de status do pedido no banco (regra só na edge)".

---

## Fluxo 3 — Atribuição de motorista → evaluate-driver → fila de aprovação → decisão → efeito no pedido

Cadeia real: webhook `DRIVER_ASSIGNED` (lalamove-webhook/index.ts:589-750) → upsert `drivers` (novo entra `PENDING_APPROVAL`, risco 5/HIGH, :631-641) →
`updateOrderStatus(MATCHED)` → `fetch evaluate-driver` síncrono (:702-708) → `evaluate-driver` grava `drivers.risk_*`, `driver_evaluations` e, se `requiresManualApproval && orderId`, `driver_approval_queue` + `alerts` (evaluate-driver/index.ts:782-857) →
`/approvals` → `useApprovalActions` (src/hooks/useApprovalActions.ts:122-200) → update `driver_approval_queue` + `drivers.status`.

### 3. Decisão da fila não tem efeito no pedido nem na Lalamove (alta)
- Aprovar/rejeitar só altera `driver_approval_queue` e `drivers.status` (`APPROVED`/`BLOCKED`/`WHITELIST`/`BLACKLIST`) — useApprovalActions.ts:122-140, :165-175, :204-212. Nenhuma chamada a `change-driver`, `cancel`, frota UAPI (`useFleetMutation`) ou update de `lalamove_orders`.
- O bloqueio automático do `evaluate-driver` (:804-823) também só rotula o motorista e grava alerta. O pedido segue com o motorista reprovado/bloqueado na Lalamove.
- `drivers.status` não é lido por nenhum elo do fluxo de pedido (o webhook não consulta status antes de vincular, :589-675).
- Detalhe: aprovação/rejeição com `.eq('status','PENDING_APPROVAL')` atualiza 0 linhas sem erro quando o motorista já estava `APPROVED` (reavaliação de motorista antigo) — a fila diz "rejeitado" e o motorista continua `APPROVED`.

### 7. Webhook lê envelope `evaluation` inexistente (media)
- `evaluate-driver` devolve o objeto plano `EvaluationResult` (`approved`, `autoBlocked`, `requiresManualApproval`, `riskScore`…): evaluate-driver/index.ts:73-83 e :860-863. O front já corrigiu isso (src/hooks/useEvaluateDriver.ts:26).
- O webhook lê `evalResult.evaluation?.autoBlocked` / `…requiresManualApproval` / `evalResult.driver?.name` (lalamove-webhook/index.ts:722-735) → sempre `undefined` → os `sendNotification('DRIVER_BLOCKED'|'APPROVAL_REQUIRED')` nunca rodam e o log de avaliação sai vazio.

### 8. Alertas gravados direto em `alerts` sem despacho (media)
- `evaluate-driver` insere `DRIVER_BLOCKED`/`APPROVAL_REQUIRED` em `alerts` (:812-822, :843-852) e `lalamove-api` insere "Endereço impreciso" e "Cancelamento sem reflexo no banco" (index.ts:898-905, :1065-1076) sem chamar `send-notification` nem `add_job('notification')`.
- Não há trigger genérico em `alerts` (grep `ON public.alerts` em migrations com trigger = 0); a migration 20261203230000_alertas_seguranca_enfileiram_entrega.sql:1-25 corrigiu só os alertas de segurança e documenta que alerta sem `add_job` depende do escalonamento (que exige `escalation_enabled`).
- Com o item 7, ninguém é avisado de motorista bloqueado ou aprovação pendente; o alerta só aparece se alguém abrir `/alerts`.

---

## Fluxo 4 — Incidente → score de risco → /risk-rules → alertas → escalonamento → send-notification → histórico

Cadeia real: `/incidents` → `useIncidents.createIncident` (src/hooks/useIncidents.ts:152-165) → `driver_incidents` → `recalculateDriverRiskScore` → `evaluate-driver` com `{driverId, triggeredBy:'MANUAL'}` (:263-275) →
regras ativas `risk_rules` (evaluate-driver/index.ts:733-752, `evaluateCondition` :417-500) → `drivers.risk_*`.
Alertas → `send-notification` (canais whatsapp/zapp, sms, email, slack, n8n, bitrix24: send-notification/index.ts:357-415, :972) → `alerts_sent` (recordNotificationLog :1139) / `notification_messages`; escalonamento: cron → `escalate-alerts` → RPC `get_pending_escalations` (escalate-alerts/index.ts:57) → `send-notification` com `is_escalation` (:73-84) → `alerts.escalated_at` (send-notification/index.ts:1077-1081). Histórico: `/notification-history` lê `notification_messages`, `alerts_sent`, `order_geo_events` (src/hooks/useNotificationHistory.ts:107, :136, :280).

### 9. Incidente → reavaliação descarta "aprovação manual" (media)
- A reavaliação vinda de incidente não manda `orderId` (useIncidents.ts:265-267). No `evaluate-driver`, `requiresManualApproval` só gera fila/alerta quando há `orderId` (evaluate-driver/index.ts:825). Score HIGH (5–8) por incidente vira só número em `drivers.risk_score`: sem fila, sem alerta, sem notificação.
- Não há trigger em `driver_incidents` (grep), então incidente CRITICAL também não gera alerta próprio.

### 10. Regras de risco sobre colunas sem produtor (media)
- A tela oferece `failed_deliveries`, `cancelled_deliveries`, `rating`, `external_rating`, `external_total_deliveries`, `external_success_rate` (src/pages/RiskRulesPage.dialogs.tsx:18-32), e o avaliador os lê de `drivers` (evaluate-driver/index.ts:429-476).
- Nenhuma edge/migration escreve essas colunas (grep: `failed_deliveries`/`cancelled_deliveries` só têm o 0 inicial em evaluate-driver; `external_*` só aparecem em DDL/views; `rating` só tem o default 5 em evaluate-driver/index.ts:601). O webhook só incrementa `completed_deliveries`/`total_deliveries` (lalamove-webhook/index.ts:496-500). Única via é edição manual em `useDrivers` (src/hooks/useDrivers.ts:166).
- Efeito: regra "falhas > N" ou "avaliação externa < X" fica ativa e nunca dispara (mesmo padrão já corrigido para `completion_rate` na 20261204180000).

### 16. Canais de notificação sem secrets em produção (critica) — já catalogado
- `sendWhatsApp` depende de `ZAPP_API_*` ou `EVOLUTION_API_*` (send-notification/index.ts:1205-1215), e-mail de `RESEND_API_KEY` (:1340), Slack de `SLACK_WEBHOOK_URL` (:1420). PENDÊNCIAS (GM-074): `list_secrets` de produção sem nenhum deles e `alerts_sent = 0` desde sempre. Título: "Teste ponta a ponta de notificação (aproximando/chegou no WhatsApp)".

### 17. Escalonamento com função viva desatualizada (alta) — já catalogado
- Arquivo `20261121193000_fix_escalation_pipeline.sql:32-58` tem janela/destinatário; PENDÊNCIAS afirma que a definição viva não tem. Não verificado por mim (sem banco). Título: "Pipeline de escalonamento de alertas efetivo (janela 24h, destinatário, seed)".

---

## Fluxo 5 — Login → lockout → MFA → reset de senha → aprovação de reset

Cadeia real: `AuthPage` → RPC `check_login_lockout_v2` (src/hooks/useLoginLockout.ts:21) → `signInWithPassword` (src/hooks/useAuth.tsx:92) → falha: `record_failed_login_v2` (:49) / sucesso: `clear_login_attempts` (:77) (AuthPage.tsx:70-99) →
`ProtectedRoute` decide `/mfa-enroll` ou `/mfa-verify` (src/components/auth/ProtectedRoute.tsx:108-142) → `useMFA` (supabase.auth.mfa.*).
Reset: `ForgotPasswordPage` → `supabase.auth.resetPasswordForEmail` direto (src/pages/ForgotPasswordPage.tsx:34). Aprovação: `/password-reset-approvals` → `usePasswordResetActions` (src/hooks/usePasswordResetActions.ts:20-50) → update `password_reset_requests` + `resetPasswordForEmail`.

### 19. Lockout só no cliente (alta) — já catalogado
- O bloqueio é uma checagem do navegador antes de chamar o GoTrue (AuthPage.tsx:70-75); chamada direta a `/auth/v1/token` ignora. O OAuth Google (AuthPage.tsx:278) também não passa pelo lockout. Título: "Bloqueio de login no servidor".

### 20. Fila de reset sem produtor; "esqueci a senha" contorna a aprovação (media) — já catalogado
- Nenhum código insere em `password_reset_requests` (grep em src/ e supabase/functions: só update). O "esqueci a senha" envia o link direto (ForgotPasswordPage.tsx:34), então a tela de aprovação fica permanentemente vazia e a aprovação é decorativa. Título: "Fila de reset de senha sem produtor (edge password-reset-request e RPC email_has_account)".

---

## Fluxo 6 — Relatórios / SLA / métricas → exportação

Cadeia real: `/sla` → `useSLAMetrics` (src/hooks/useSLAMetrics.ts:52-66) lê `lalamove_orders(status, scheduled_at, estimated_delivery, actual_delivery, created_at)`; `/reports` → `useReportData` (src/pages/reports/useReportData.ts:75-107) → `onTimeRate` (src/lib/onTimeRate.ts) → `exportToCSV/JSON/PDFText` (src/utils/exportUtils.ts:20-102; ReportsPage.tsx:80-90). `/delivery-metrics` e `/analytics` usam as mesmas colunas (useDeliveryMetrics.ts:52, useAnalyticsData.ts:74).

### 2. Pontualidade/SLA sem prazo (alta)
- A régua de pontualidade exige `estimated_delivery ?? scheduled_at` ou `delay_minutes` (src/lib/onTimeRate.ts `prazoDe`/`isOnTimeMeasurable`).
- Nenhum produtor escreve `estimated_delivery` (grep em supabase/functions, migrations 2026* e src: só leitura em bitrix24-* e telas), `scheduled_at` (item 11) ou `delay_minutes` (só leitura em evaluate-driver/index.ts:378 e views).
- O ETA calculado pelo motor geo fica em `active_tracking` (e depende do item 1), não volta para o pedido.
- Efeito: `/sla` mostra pontualidade "sem dados" e `atRiskDeliveries` sempre 0 (useSLAMetrics.ts:99-104); `/reports` converte `null` em **0%** (useReportData.ts:107) e o PDF exportado imprime "Pontualidade: 0%" (ReportsPage.tsx:90). Por motorista, `onTimeRate` também 0 (useReportData.ts:167). Não catalogado.

---

## Itens Bitrix24 / n8n (dono decidiu em 28/11/2026 tirar o Bitrix24 do ecossistema) — candidato_descomissionamento

### 21. Pedidos criados por n8n (F02) nunca entram em `lalamove_orders`; F03/F04 órfãos (media)
- `n8n/workflows/f02-pedido.json` faz `POST https://rest.lalamove.com/v3/orders` direto e grava só no SPA do Bitrix24; `f01-cotacao.json` idem para cotação. Esses pedidos não têm linha local; quando chega `ORDER_STATUS_CHANGED`, o webhook só loga "not found in database" (lalamove-webhook/index.ts:786). O `ORDER_CREATED` (:1152-1175) só cobriria se a Lalamove emitir esse evento para pedidos via API — NÃO VERIFICADO.
- `f03-rastreamento.json` (webhook `lalamove-eventos`) não recebe mais eventos (URL registrada na edge em 21/11 segundo PENDÊNCIAS PE-8) e o "Trigger POD" que aciona o F04 (f03-rastreamento.json:179-187) fica sem gatilho.
- Já catalogado: "F01/F02 do n8n como chamadas finas à lalamove-api, sem chave no n8n". Recomendação coerente com a decisão do dono: descomissionar F00–F04 junto com o Bitrix24, e não "afinar".

### 22. Sincronização de status para Bitrix24 (media)
- Trigger `on_order_status_change_sync_bitrix24` (migration 20251224183135_….sql:38-39) enfileira em `bitrix24_sync`; nenhum cron drena (`bitrix24-process-queue` só pelo botão em Bitrix24Page); canal `bitrix24` de tarefa em send-notification (index.ts:972, :1472).
- Já catalogado: "Drenagem/sincronização automática do Bitrix24 por cron (marcada como implementada, não agendada)" e "Vocabulário único de status geo/CRM: lalamove_status nunca escrito e Bitrix24 sempre em 'NEW'". Não investir: remover trigger, fila, edges e canal no descomissionamento.

---

## Limites desta auditoria
- Sem acesso ao banco `iecgydonctmabiijadsf`: estado vivo de funções, triggers, cron e contagens = NÃO VERIFICADO (citado do doc PENDÊNCIAS quando usado).
- Contrato exato dos eventos v3 (presença de evento de localização, POD e ORDER_CREATED para pedidos via API) = NÃO VERIFICADO; baseado em normalize.ts e docs/ANALISE_EXAUSTIVA_E_PLANO_INTEGRACAO_2026-11-21.md §5.2.
- Nenhum teste executado (tarefa só leitura).
