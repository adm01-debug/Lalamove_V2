# Auditoria B — Edge Functions × código (05/12/2026)

Escopo: `supabase/functions/*` (28 edges + `_shared`), somente leitura, HEAD local do repo.
Fonte de deduplicação: `docs/auditorias/PENDENCIAS_DOCS_X_REALIDADE_2026-12-05.md` (abaixo "catálogo").
Método: grep de chamadores (`functions.invoke`, `functions/v1/<nome>`, `invoke_edge`, n8n/workflows/*.json,
vercel.json, e2e, scripts), leitura das entradas/gates de cada edge, script de `.from()/.rpc()` × migrations,
script de `fetch(` sem `signal`, script de exports de `_shared` sem uso.
Limite: nada foi verificado em produção (sem MCP do banco `iecgydonctmabiijadsf`); estado de produção = NÃO VERIFICADO.

## Contagens

- Edges: 28 (+ `_shared`). verify_jwt declarado: 15; ausente (default true no deploy via CLI): 13.
- Sem nenhum chamador no repo: 3 (external-db-bridge, mcp-query, geo-admin). Chamadas para edge inexistente: 0
  (só nomes fictícios em testes: `edge`, `inexistente`, `nada`, `x`).
- Ações internas sem chamador: 27 (lalamove-uapi 10, lalamove-api 4, geo-gateway 1, route-analyzer 1,
  external-companies 2, bitrix24-sync 1, geo-admin 2, external-db-bridge 5 operações, ...).
- Tabelas/RPCs inexistentes nas migrations: 0 novas (todas as `.from()`/`.rpc()` têm CREATE; só as colunas
  `delivery_contact_*` do job-worker, já catalogadas; `suppliers`/`supplier_branches` são do banco EXTERNO).
- TODO/FIXME/stub/`not implemented` em código de edge: 0 marcadores; 1 comentário de pendência real
  (bitrix24-sync/index.ts:94-95) e 1 "não implementado" por decisão (Google sem snap/isochrone/optimization/tilequery).
- fetch sem timeout: 11 pontos (4 já catalogados, 7 novos).
- Achados: 26 novos + 27 já catalogados referenciados.

## Matriz por edge

Legenda verify_jwt: `true`/`false` = declarado em supabase/config.toml; `ausente` = sem bloco (default do CLI = true;
o catálogo DT-04 registra que em produção algumas estão com false).

| Edge | Quem chama | verify_jwt | Auth em código | Ações/rotas internas (sem chamador em **negrito**) | TODO/stub | fetch sem timeout | Tabela/coluna/RPC inexistente | Segredos (Deno.env) |
|---|---|---|---|---|---|---|---|---|
| bitrix24-process-queue | front `src/pages/Bitrix24Page.tsx:25` (botão manual); nenhum cron | ausente | nenhuma | — | — | index.ts:268 | — | BITRIX24_CLIENT_ID, BITRIX24_CLIENT_SECRET, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY |
| bitrix24-sync | front `useBitrix24.ts:43,110,152,165`; redirect OAuth do Bitrix24 (GET); job-worker `bitrix_sync` (sem produtor) | true (config.toml:78-79) | nenhuma (só verify_jwt) | get_auth_url, oauth_callback, refresh_token, sync_order, get_connection_status, **get_deals**, disconnect | comentário de pendência :94-95 | index.ts:409 | — | BITRIX24_CLIENT_ID, BITRIX24_CLIENT_SECRET |
| check-driver-alerts | cron `check-driver-alerts` */2 (migrations 20261123190000, 20261128150000); simulate-driver-movement:273 | ausente | nenhuma | — | — | — (usa invoke) | — | SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY |
| check-external-api | front `healthChecks.ts:139`, `useGeoAdmin.ts:340` | ausente | requireRole (index.ts:57) | lalamove, bitrix24, evolution, mapbox, google (todas usadas) | — | — | — | BITRIX24_WEBHOOK_URL, EVOLUTION_API_URL/KEY, GOOGLE_MAPS_SERVER_KEY, MAPBOX_ACCESS_TOKEN, MAPBOX_SERVER_TOKEN |
| escalate-alerts | cron `escalate-unacknowledged-alerts` */5 (20261122140000) | ausente | nenhuma | — | — | — | — | SUPABASE_* |
| evaluate-driver | front `useEvaluateDriver.ts:53`, `useIncidents.ts:265`; lalamove-webhook:702; job-worker (`webhook`, `evaluation`) | ausente | Bearer == service_role ou requireRole operator+ (index.ts:523-530) | — | — | — | — | SUPABASE_* |
| external-companies | front `useExternalData.ts:49,71,86,102` | ausente | requireRole admin/manager/operator (:62) | list, **get** (só hook morto `useExternalRecord`), search_address, **schema**, stats | — | — | suppliers/supplier_branches no banco externo (não verificável) | EXTERNAL_SUPABASE_URL, EXTERNAL_SUPABASE_SERVICE_ROLE_KEY |
| external-db-bridge | **nenhum** | ausente | Bearer + requireRole admin, sem MFA (:223-238) | **select/insert/update/delete/rpc** | — | — | — | EXTERNAL_SUPABASE_URL/SERVICE_ROLE_KEY, EXTERNAL_DB_ALLOWED_RPCS, SUPABASE_ANON_KEY |
| geo-admin | **nenhum** (só chave em `src/lib/queryKeys.ts:37`) | true | decodifica JWT + user_roles admin (:49-55) | **rotate-mapbox-token**, **revoke-mapbox-token** | — | — | — | MAPBOX_SERVER_TOKEN, MAPBOX_TOKENS_API_TOKEN, MAPBOX_USERNAME, SUPABASE_PROJECT_REF |
| geo-gateway | front (useGeoSearch, useGeo, useGeoAdmin, useRegionResolver, useMapbox, lib/geo-gateway, MapsSettingsPage); send-notification/static-map.ts; lalamove-api/geocode-fallback.ts; job-worker; n8n f00/f01/bundle | true | verify_jwt; provider-status requireRole admin/manager (:236) | autocomplete, place-details, geocode, geocode-batch, reverse, route, matrix, static, snap, **validate**, isochrone, optimization, tilequery, provider-status, count-map-load | Google sem snap/isochrone/optimization/tilequery (decisão, providers/google.ts:5-6) | — (comPrazo) | — | GOOGLE_MAPS_SERVER_KEY, MAPBOX_ACCESS_TOKEN, MAPBOX_SERVER_TOKEN |
| get-mapbox-token | front `useMapboxToken.ts:29`, `healthChecks.ts:49`, `useSystemHealth.ts:33`; e2e | true | requireRole MAP_ROLES (:47) | — | — | — | — | MAPBOX_ACCESS_TOKEN |
| job-worker | cron `process-job-queue` * * * * * (20261122140000); send-notification (enfileira `notification`) | true | **só presença do header** (:1313-1316) | webhook, notification, evaluation, bitrix_sync, email, whatsapp, slack, lalamove_sync (sem produtor), pod_fetch, geo_backfill, route_plan, eta_refresh | — | — (invoke) | `lalamove_orders.delivery_contact_*` (catalogado) | SUPABASE_* |
| lalamove-api | front NewOrderDialog:325,430, FetchOrderDialog:29, OrderDetailModal:119,158,176, ImportCSVDialog:120; lalamove-gateway; check-external-api; job-worker (`sync`) | true | requireRole por ação (:732-758) + Bearer service_role | cities, quotation, **get-quotation**, order, get-order, fetch-order, fetch-orders-bulk, **edit-order**, cancel, priority-fee, get-driver, change-driver, **set-webhook**, **webhook-selftest**, sync | — | — | — | LALAMOVE_API_KEY, LALAMOVE_API_SECRET, LALAMOVE_BASE_URL |
| lalamove-gateway | front `src/lib/lalamove-api.ts:68` (useLalamove, uapi-proxy, LalamoveV3Explorer) | true | getClaims (:202) e repassa o JWT | 20 rotas; `v3`, `uapi`, `call`, `update_v3_keys` sempre "unsupported" | — | — | — | SUPABASE_ANON_KEY |
| lalamove-token-refresh | cron `lalamove_uapi_token_refresh_hourly` (20261122140000) | true | **nenhuma** | — | — | — | — | LALAMOVE_UNIFIED_PROXY_URL/KEY (nunca existiram) |
| lalamove-uapi | front `useLalamoveUapi.ts` (list-orders, wallet-transactions, download-receipt, coupons, exchange-coupon, fleet-*, favorite-driver, block-driver), `lib/lalamove-api.ts` (set-token, v3-keys-status); via gateway (status, user-info, wallet-balance, city-info, refresh-token) | true | requireRole admin em status/set-token(+MFA)/token-status/v3-keys-status/bulk-import | **order-detail, order-status, search-orders, cancel-order, cancel-eligibility, last-order, rate-driver, corporate-info, bulk-import, token-status** | — | — | — | LALAMOVE_API_KEY, LALAMOVE_API_SECRET |
| lalamove-webhook | Lalamove (externo) direto ou via llm-wh; lalamove-api `webhook-selftest` | false | HMAC do corpo (index.ts:269-306, security.ts) | 16 eventos | — | :572, :702 | — | LALAMOVE_API_SECRET, LALAMOVE_TRUSTED_IPS |
| llm-wh | Lalamove (URL curta) | false | nenhuma (repassa com Bearer service_role) | — | — | :73 | — | SUPABASE_* |
| mcp-query | **nenhum** | false | getUser + RPC can_run_db_diagnostics | 12+ operações de introspecção | — | — | — | SUPABASE_ANON_KEY |
| new-device-alert | front `useDeviceDetection.ts:79` | ausente | getUser (:80-84) | — | — | — | — | RESEND_API_KEY, SUPABASE_ANON_KEY |
| passkey-login | front `useWebAuthn.ts:223,247` | ausente | nenhuma (fluxo pré-login) | challenge, login | — | — | — | PASSKEY_EXPECTED_ORIGIN, ALLOWED_ORIGINS (lido e não usado) |
| rotate-tokens | cron `bitrix24_rotate_tokens_hourly` (migration 20261206180000) | ausente | isServiceRoleCaller ou requireAdmin (:97-101) | — | — | :150 | — | BITRIX24_CLIENT_ID, BITRIX24_CLIENT_SECRET |
| route-analyzer | front `AIRouteChatbot.tsx:67` | true | requireRole admin/manager/operator (:67) | analyze-routes, **analyze-order**, analyze-drivers, analyze-alerts | — | — | — | LOVABLE_API_KEY |
| send-notification | front `OrderGeoEvents.tsx:87`; escalate-alerts, check-driver-alerts, lalamove-webhook:572, job-worker | true | verify_jwt + `isServiceRoleCaller` local que só lê o claim (:61-74) | canais whatsapp, email, slack, sms, n8n | — | — | — | EVOLUTION_*, RESEND_API_KEY, EMAIL_FROM, SLACK_WEBHOOK_URL (+ ZAPP_API_URL/KEY/INSTANCE_NAME, SMS_PROVIDER/SMS_PROVIDER_API_KEY/SMS_SENDER via _shared) |
| simulate-driver-movement | front `LiveMapPage.tsx:127` | true | ENVIRONMENT=development + papel (:66-75) | — | — | :273 | — | ENVIRONMENT |
| telemetry-csp-report | navegador via `vercel.json` report-uri | false | nenhuma (público por natureza; rate limit por IP) | — | — | — | — | — |
| test-notification | front `useTestNotification.ts:15`, `useMessaging.ts:335` | ausente | requireRole admin/manager (:61) | canais whatsapp, email, slack, bitrix24, n8n | — | :161, :205, :250, :303 | — | RESEND_API_KEY, SLACK_WEBHOOK_URL |
| zapp-callback | Zapp (externo) | ausente | HMAC `X-Zapp-Signature` (POST); segredo em header (GET) | POST callbacks (optout, incident, order_metadata, tracking_event, operator_badge, stop_proof); GET cartão do pedido | — | — | — | ZAPP_CALLBACK_SECRET |

## 1. Edges sem chamador e chamadas a edges inexistentes

- **[media] [morto] external-db-bridge sem nenhum chamador, mas expõe escrita no banco externo** — evidência: grep `external-db-bridge` em src/, supabase/functions (fora de schemas.ts), migrations, n8n, scripts = 0; operações insert/update/delete/rpc com a service_role do banco externo (external-db-bridge/index.ts:17-29, :297) liberadas para qualquer admin sem MFA (:237) — falta: decidir remover a edge (e o bloco de schema) ou ligá-la a uma tela; enquanto existir, exigir MFA — (novo; o catálogo só cita os 2 testes dela contra produção)
- **[media] [morto] mcp-query sem chamador no repo e com verify_jwt=false** — evidência: config.toml:44-45; grep `mcp-query` fora de schemas.ts = 0 (front, edges, cron, n8n) — falta: confirmar se algum MCP externo usa (NÃO VERIFICADO); se não, remover — (novo)
- **[media] [iniciado-abandonado] geo-admin sem chamador** — evidência: só `src/lib/queryKeys.ts:37-38`; nenhum `invoke('geo-admin')` — (já catalogado: "Rotação do token Mapbox via Tokens API (geo-admin) deployada e nunca executada", QA-281)
- Chamadas a edge inexistente: nenhuma. `mapbox-proxy` só aparece em comentários (config.toml:93-97, useMapbox.ts:57) — (já catalogado: GEO_PENDENCIAS desatualizado, linha 156).
- Edges só com chamador externo (não "mortas"): lalamove-webhook, llm-wh (Lalamove), zapp-callback (Zapp), telemetry-csp-report (navegador/vercel.json). Edges só por cron: check-driver-alerts, escalate-alerts, job-worker, lalamove-token-refresh, rotate-tokens.

## 2. Ações internas nunca chamadas e ações do front que a edge não trata

- **[media] [morto] lalamove-uapi: 7 ações sem chamador além das já catalogadas** — evidência: `order-status` (index.ts:947), `search-orders` (:957), `last-order` (:981), `rate-driver` (:1024), `corporate-info` (:1039), `bulk-import` (:1074), `token-status` (:874); grep das strings em src/, edges, scripts, n8n = 0 — falta: remover junto com o schema (`_shared/schemas.ts` lalamoveUapiV1) — (novo; complementa "lalamove-uapi reescrita como cliente fino; remover ações mortas", AI-4.3r, que cita só order-detail/cancel-order/cancel-eligibility)
- **[media] [com falha] Ações de escrita da UAPI usadas pela tela sempre falham** — evidência: front chama `exchange-coupon` (useLalamoveUapi.ts:346) e `favorite-driver`/`block-driver` (:440); a edge chama a UAPI do servidor, que responde `ret 10010` (comentário lalamove-uapi/index.ts:311-313, :1133-1135); o fallback de snapshot só cobre leituras (`SNAPSHOT_ACTIONS`, :323-336) — falta: rotear escrita pelo coletor no navegador ou esconder os botões — (novo; relacionado a AI-4.3r)
- **[baixa] [morto] lalamove-api: get-quotation e edit-order sem chamador** — evidência: index.ts:786, :984; grep `get-quotation`/`edit-order` fora da edge = 0 (gateway não roteia) — falta: remover ou expor — (novo). `set-webhook`/`webhook-selftest` também sem chamador (:1263, :1285) — (já catalogado: "Tela de Configurações mostra URL de webhook ativa, botão registrar e teste de assinatura", AI-5.4)
- **[baixa] [morto] geo-gateway `validate` (Address Validation) sem chamador** — evidência: geo-gateway/index.ts:151-153, schemas.ts:292; grep `action: 'validate'` em src/edges/n8n = 0; a API foi mantida desligada por decisão (catálogo GM-002) — falta: remover o caminho — (novo)
- **[baixa] [morto] route-analyzer `analyze-order` sem chamador** — evidência: route-analyzer/index.ts:97; AIRouteChatbot.tsx só envia analyze-routes/drivers/alerts; grep `analyze-order` em src = 0 — (novo)
- **[baixa] [morto] external-companies `schema` sem chamador e `get` só usado por hook morto** — evidência: external-companies/index.ts:155, :316; `useExternalRecord` (useExternalData.ts:71) tem 0 usos — (novo)
- **[baixa] [morto] bitrix24-sync `get_deals` sem chamador** — evidência: bitrix24-sync/index.ts:388; grep `get_deals` em src = 0 — candidato a descomissionamento (Bitrix24 sai do ecossistema, decisão de 28/11) — (novo)
- **[baixa] [morto] Hook `useEvaluateDriverOnAssignment` sem uso** — evidência: src/hooks/useEvaluateDriver.ts (0 usos fora do arquivo) — (novo)
- Front → ação não tratada: `lalamove.v3Call`/`uapi.call` (LalamoveV3Explorer, uapi-proxy.ts:77-89) caem em `unsupported` (lalamove-gateway/route.ts:128-145) — (já catalogado: AI-5.5 e GW-1). Paginação `orders` não avança (route.ts:119-125) — (já catalogado: GW-1).
- `lalamove_sync` do job-worker sem produtor (job-worker/index.ts:1219) — (já catalogado: "Cron lalamove-sync-active", AI-7.1).

## 3. Colunas/tabelas/RPCs inexistentes (falha silenciosa)

- Script: todas as tabelas de `.from()` e RPCs de `.rpc()` das edges têm CREATE nas migrations. Colunas usadas em
  `.select/.eq/.insert/.update` de uma linha: só `lalamove_orders.delivery_contact_name/phone` (job-worker/index.ts:789-791) não existe — (já catalogado: "ETA_DELAY — emissor do job-worker", GM-050).
- **[media] [com falha] bitrix24-sync `disconnect` nunca apaga o token e responde sucesso** — evidência: bitrix24-sync/index.ts:427 `delete().neq("id", "")` com `bitrix24_tokens.id UUID` (migration, CREATE TABLE public.bitrix24_tokens) → Postgres 22P02 (texto vazio não é uuid); o erro não é lido e a resposta é `{success:true}` (:429-432) — falta: candidato a descomissionamento; se mantido, filtrar por coluna válida e checar `error` — (novo)
- **[baixa] [com falha] zapp-callback apaga o metadata da conversa na resposta manual** — evidência: zapp-callback/ledger.ts:327-331 `update({ metadata: { manual_reply_at } })` sobrescreve o jsonb inteiro — falta: mesclar com o metadata existente — (novo)
- `suppliers`/`supplier_branches` (external-companies/index.ts:140-291) vivem no banco externo; existência NÃO VERIFICADA.

## 4. Falhas de segurança

- **[crítica] [com falha] job-worker executa jobs arbitrários com service_role para qualquer usuário logado** — evidência: config.toml:63-64 (verify_jwt=true só exige JWT válido); job-worker/index.ts:1313-1316 só confere se o header existe; :1354-1361 processa o corpo sem conferir que `jobId` está em `job_queue`; o client é service_role (:54-65), então `notification`/`email`/`whatsapp` chamam send-notification como service_role e os destinatários ad-hoc passam (send-notification/index.ts:589-591, :706-708); `evaluation`/`webhook` chamam evaluate-driver como "chamador confiável" que confia no payload (evaluate-driver/index.ts:520-530); `mark_job_completed/failed` aceita qualquer `jobId` (:1255, :1280) — falta: aceitar só service_role (`isServiceRoleCaller`) e exigir que o job exista em PROCESSING — (novo)
- **[alta] [com falha] Silêncio noturno reenfileira destinatários de chamador comum e o worker os entrega como service_role** — evidência: send-notification/index.ts:221-231 grava `payload: { ...validation.data, metadata }` (com `recipients`/`metadata.recipients`) sem saber quem chamou; o job-worker repassa como service_role (job-worker/index.ts:126-140) e o filtro de :589-591/:706-708 passa a aceitar — falta: tirar os destinatários ad-hoc do payload quando o chamador não é service_role — (novo; mesma família de "skip_dedup/is_escalation aceitos de qualquer usuário autenticado", QA-109)
- **[alta] [com falha] Callback OAuth do Bitrix24 recusado (401) pelo verify_jwt** — evidência: config.toml:78-79 verify_jwt=true; redirect_uri = `/functions/v1/bitrix24-sync?action=oauth_callback` (bitrix24-sync/index.ts:83) chega como GET do navegador sem Authorization — falta: candidato a descomissionamento; se mantido, edge de callback separada com verify_jwt=false + state assinado — (novo; ajuda a explicar "Integração Bitrix24 nunca ativada", DT-03)
- **[media] [com falha] bitrix24-sync sem checagem de papel** — evidência: grep `requireRole` em bitrix24-sync = 0; qualquer autenticado chama `disconnect` (:426), `get_deals` (:388, lê o CRM) e `sync_order` — candidato a descomissionamento — (novo)
- **[media] [com falha] `requireAdmin` diz exigir MFA e não exige** — evidência: _shared/auth.ts:125-140 (comentário "com MFA obrigatoria", mas não passa `requireMfa`); grep `requireMfa` fora de auth.ts = 0 (só lalamove-uapi tem gate próprio em :115/:825). Afeta rotate-tokens (:99), e por padrão external-db-bridge, geo-admin, test-notification — falta: `requireAdmin` passar `{ requireMfa: true }` — (novo)
- **[media] [com falha] Caminho do cron do rotate-tokens provavelmente recusado** — evidência: `isServiceRoleCaller` (_shared/auth.ts:107-122) valida o JWT de service_role com `auth.getUser(token)`, que exige `sub` (o JWT service_role não tem usuário); o cron manda JWT do vault, não a chave literal (rotate-tokens/index.ts:91-96; migration 20261206180000:11-30) → cai em requireAdmin → 401/403. NÃO VERIFICADO em produção — candidato a descomissionamento (Bitrix24) — (novo; relacionado a "rotate-tokens sem gate de service_role e sem agendador", QA-105)
- **[media] [com falha] CORS `*` em lalamove-gateway e lalamove-token-refresh** — evidência: lalamove-gateway/index.ts:2, :15-19 e lalamove-token-refresh/index.ts:2, :58, :197 usam `corsHeaders` do supabase-js (`Access-Control-Allow-Origin: '*'`, node_modules/@supabase/supabase-js/src/cors.ts:88), ignorando a allowlist de `_shared/cors.ts` (`corsFor`) — falta: trocar por `corsFor(req)` — (novo)
- **[media] [com falha] lalamove-token-refresh sem gate de papel** — evidência: config.toml:73-74 (só verify_jwt); index.ts:195-345 sem requireRole/isServiceRoleCaller; com refresh_token gravado, qualquer logado dispara a tentativa direta (:339-345), que gasta o refresh de uso único e recebe 10010 — falta: exigir service_role — (novo; mesma família de "requireAdmin em refresh-token e bulk-import do lalamove-uapi", AI-B9)
- **[media] [com falha] passkey-login: desafio anônimo sem limite** — evidência: passkey-login/index.ts:93-106 insere uma linha em `webauthn_challenges` por chamada, sem rate limit nem limpeza; edge sem bloco no config.toml (depende de a anon key ser JWT); `allowedOrigins` (:13-16) é lido e nunca usado — falta: rate limit por IP e limpeza de expirados — (novo; passkey não aparece no catálogo)
- **[media] [com falha] job-worker devolve `stack` do erro na resposta 500** — evidência: job-worker/index.ts:1286-1292 (`stack: errorStack`) devolvido por :1362-1370 — falta: remover stack do corpo — (novo; a lista de exposição do catálogo, FE-036, não cita o job-worker)
- **[baixa] [com falha] zapp-callback GET usa o segredo do HMAC como chave estática** — evidência: zapp-callback/index.ts:43-48 compara `x-zapp-key`/`Bearer` com `ZAPP_CALLBACK_SECRET` (comparação comum, não constante); quem captura um GET forja callbacks POST assinados — falta: segredo separado para leitura e `timingSafeEqual` — (novo)
- **[baixa] [com falha] lalamove-uapi loga a resposta UAPI inteira com `logger.error`** — evidência: lalamove-uapi/index.ts:304-306 (`logger.error` sempre loga em produção, _shared/logger.ts:10-13) — pode levar dados de pedido/motorista para o log — (novo)
- **[baixa] [com falha] llm-wh repassa `x-forwarded-for` do chamador** — evidência: llm-wh/index.ts:61-64; o gate de IP do webhook usa esse header — (já catalogado: "gate de IP no lalamove-webhook que o código só registra em log", QA-294)
- Já catalogados: check-driver-alerts/escalate-alerts/bitrix24-process-queue sem auth (DT-04); zapp-callback sem verify_jwt=false (MSG-096); refresh-token do lalamove-uapi sem admin (AI-B9); geo-admin devolve token (QA-045); skip_dedup/is_escalation (QA-109); 500 com `.message` em external-companies/lalamove-uapi/llm-wh/test-notification/mcp-query (FE-036); janela anti-replay do webhook (AI-B20); apiKey do corpo do webhook (AI-3.1); token pk. sem allowedUrls (MB-002).

## 5. TODO/FIXME/stub/mock em edges e `_shared`

- Nenhum `TODO`/`FIXME`/`not implemented`/`throw new Error('TODO')`/mock em código de produção das edges.
- **[baixa] [parcial] Pendência deixada em comentário no OAuth do Bitrix24** — evidência: bitrix24-sync/index.ts:94-95 "This action should probably be handled differently (it's a GET usually)" — candidato a descomissionamento — (novo; ver o 401 da seção 4)
- **[baixa] [morto] Exports de `_shared` sem nenhum chamador de produção** — evidência: `_shared/http.ts:83 getComPrazo`, `_shared/httpTimeout.ts:33 ehTimeout`, `_shared/phone.ts:80 isDeliverablePhone`, `_shared/specialRequests.ts:59 SERVICE_TYPES`, `send-notification/recipients.ts:76 firstByRole` (só testes) — (novo). `router.ts` (resolveChannels/shouldFallback/applyQuietHours/suppressionReason) — (já catalogado: "Fallback temporizado WhatsApp→SMS sem consumidor", QA-147); `resolveGeoRecipient` — (já catalogado: GM-059)
- Google sem snap/isochrone/optimization/tilequery: não implementado por decisão (providers/google.ts:5-6); o gateway responde 501 sem failover para Mapbox nessas ações (index.ts:148-156). Informativo.

## 6. Integrações planejadas pela metade

- **Mensageria Zapp/SMS**
  - zapp-callback sem `verify_jwt=false` — (já catalogado: MSG-096); sem contrato `_shared/contract.ts` — (já catalogado: FE-045)
  - SMS: `_shared/channels/sms.ts` tem `parseDeliveryReport`/`parseInbound` (Comtele/Zenvia) sem receptor — (já catalogado: "Edge sms-callback", MSG-126); provedor/segredos — (já catalogado: MSG-004, MSG-120, MSG-122)
  - check-external-api checa Evolution e não Zapp (index.ts:77) — (já catalogado: MSG-141)
  - Itens novos desta área: GET por segredo estático e metadata sobrescrito (seções 3 e 4).
- **geo-gateway providers**: `validate` morto (novo); Google sem 4 ações por decisão; geo-admin nunca executado (QA-281).
- **route-analyzer**: `LOVABLE_API_KEY` ausente (já catalogado: DT-02); operator liberado (DT-45); rate limit (DT-25); `analyze-order` morto (novo).
- **Lalamove UAPI**: escrita sempre 10010 (novo); 7 ações mortas (novo); worker de renovação só vigia (já catalogado: QA-067, AI-B8); proxy `LALAMOVE_UNIFIED_PROXY_*` nunca existiu (já catalogado: AI-B8); passagem genérica `v3/uapi/call` (já catalogado: GW-1, AI-5.5).
- **Lalamove REST/n8n**: F01/F02 do n8n chamam `rest.lalamove.com` direto (n8n/workflows/f01-cotacao.json, f02-pedido.json) — (já catalogado: AI-6.2); set-webhook não grava em `lalamove_webhook_config` (já catalogado: AI-2.7).
- **Bitrix24 — candidato a descomissionamento (decisão do dono de 28/11/2026), não completar**: bitrix24-sync (OAuth 401, sem papel, disconnect quebrado, get_deals morto), bitrix24-process-queue (sem auth — DT-04; sem reserva — QA-199; sem cron — QA-218; fetch sem timeout :268), rotate-tokens (cron provavelmente recusado; QA-105), canal `bitrix24` de test-notification (:250), check-external-api `bitrix24` (:73), job-worker `bitrix_sync` (:1203), segredos BITRIX24_CLIENT_ID/SECRET/WEBHOOK_URL, SPA 1690 nunca feito (AI-1.7). Descomissionar = remover as 3 edges, os 3 cases, os schemas e o cron `bitrix24_rotate_tokens_hourly` (migration 20261206180000, ainda não aplicada segundo o catálogo).

## Fetch sem timeout (detalhe)

- Novos: bitrix24-process-queue/index.ts:268 (crm.activity.add), lalamove-webhook/index.ts:702 (evaluate-driver), simulate-driver-movement/index.ts:273, test-notification/index.ts:161 (Resend), :205 (Slack), :250 (Bitrix24), :303 (n8n).
- Já catalogados ("Prazo (timeout) em todas as chamadas a terceiros", QA-183): bitrix24-sync/index.ts:409, rotate-tokens/index.ts:150, llm-wh/index.ts:73, lalamove-webhook/index.ts:572.
- `supabase.functions.invoke` (job-worker, escalate-alerts, check-driver-alerts) também roda sem prazo próprio — informativo.
