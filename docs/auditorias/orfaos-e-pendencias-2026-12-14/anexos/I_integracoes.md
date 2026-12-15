# Auditoria de integrações externas — Lalamove V2 (05/12/2026)

Escopo: `n8n/workflows/*.json` + `n8n/README.md`, Lalamove API v3, Mapbox/Google (geo-gateway), Zapp/WhatsApp/SMS,
Bitrix24. Somente leitura do repositório (HEAD local). **Produção não consultada**: tudo sobre estado de produção
abaixo é "NÃO VERIFICADO" ou vem citado da auditoria `docs/auditorias/PENDENCIAS_DOCS_X_REALIDADE_2026-12-05.md`
(coluna "Já catalogado").

Decisão do dono (28/11/2026): Bitrix24 sai do ecossistema → todo item Bitrix24, incluindo os fluxos n8n
(que são a integração Lalamove × Bitrix24), está como `candidato_descomissionamento`.

---

## 1. n8n — inventário por workflow

| WF | Gatilho | Chama | Credenciais esperadas | Disparado pelo repo? |
|---|---|---|---|---|
| F00 Bootstrap (`f00-bootstrap.json`, = 1º item do `bundle-import.json`) | manual | API REST do n8n em `https://n8n.atomicabr.com.br` (f00-bootstrap.json:42) para recriar F01–F04 | `N8N_API_KEY`, `B24_TOKEN` (`$env`) | não |
| F01 Cotação | webhook `POST /webhook/lalamove-cotacao`, sem auth (f01-cotacao.json:33-34) | edge `geo-gateway` (existe, verify_jwt=true, config.toml:84-85) ×2 com `Bearer $env.SUPABASE_SERVICE_ROLE_KEY` (f01:68,99); `POST https://rest.lalamove.com/v3/quotations`; Bitrix24 `crm.item.update` SPA 1690 | `SUPABASE_SERVICE_ROLE_KEY`, `LALAMOVE_API_KEY`, `LALAMOVE_HMAC_SECRET`, `B24_TOKEN` | não (robô do Bitrix24) |
| F02 Pedido | webhook `POST /webhook/lalamove-pedido`, sem auth (f02:33-34) | Bitrix24 `crm.item.get`; `POST /v3/orders`; Bitrix24 `crm.item.update` | `LALAMOVE_*`, `B24_TOKEN` | não |
| F03 Rastreamento | webhook `POST /webhook/lalamove-eventos`, `responseMode: onReceived` (f03:33-34) | Bitrix24 `crm.item.list`/`crm.item.update`; `POST https://webhook.atomicabr.com.br/webhook/lalamove-pod` (f03:187) | `LALAMOVE_HMAC_SECRET`, `B24_TOKEN` | não (seria a URL de webhook registrada na Lalamove) |
| F04 POP+POD | webhook `POST /webhook/lalamove-pod`, sem auth (f04:27-28) | `GET /v3/orders/{id}`; Bitrix24 `crm.item.update` (→WON) e `crm.timeline.comment.add` | `LALAMOVE_*`, `B24_TOKEN` | não (só o F03) |

Nenhum fluxo grava em tabela do Supabase; o único recurso Supabase usado é a edge `geo-gateway` (contrato
compatível: devolve `GeoAddress[]` com `location`, `geo-gateway/providers/types.ts:66-77`, lido em
`r0?.[0]?.location`). `grep` por `atomicabr|lalamove-cotacao|lalamove-pedido|lalamove-eventos|lalamove-pod` em
`src/`, `supabase/` e `scripts/` → zero ocorrências: **nenhum código do repo dispara esses webhooks**.

### Defeitos encontrados nos fluxos

1. **Segredo como template dentro de JS (quebra total)** — nos nós Code o README trocou a chave por
   `'{{ $env.LALAMOVE_HMAC_SECRET }}'` e `'hmac {{ $env.LALAMOVE_API_KEY }}:'` *dentro de string JavaScript*
   (f01:136, f02:89, f03:65, f04:49). Nó Code do n8n não interpola `{{ }}` (isso só vale em campos de
   parâmetro); `$env.X` sem chaves é o correto (como já fazem os nós com `$env.B24_TOKEN`). Efeito: HMAC
   assinado com o texto literal e header `Authorization: hmac {{ $env.LALAMOVE_API_KEY }}:…` → toda chamada
   F01/F02/F04 à Lalamove volta 401; no F03 toda assinatura dá inválida. Os fluxos versionados estão
   inoperantes desde a remoção dos segredos.
2. **F03 não rejeita nada** — o webhook responde 200 no recebimento (`onReceived`) e liga em paralelo
   `Respond 200` e `Valida HMAC` (connections do f03); o ramo falso vai para `⛔ Rejeitar 401`, que é um
   `noOp` (f03:97). O `n8n/README.md:31` promete "401 se inválido". Além disso valida header
   `x-llm-signature`/`x-request-signature` sobre `/webhook/lalamove-eventos`, enquanto a v3 assina no corpo
   (`lalamove-webhook/security.ts:60-100`), e mapeia eventos `ORDER_ACCEPTED`, `DRIVER_ARRIVED`… que a v3 não
   envia (ela manda `ORDER_STATUS_CHANGED` com o status dentro — `lalamove-webhook/index.ts:461,754`).
3. **Webhooks públicos sem autenticação** — F01/F02/F04 aceitam POST anônimo (parâmetros do nó webhook só
   têm `httpMethod/path/responseMode`). Com as chaves corrigidas, quem souber a URL do F02 cria pedido pago
   na Lalamove para qualquer `spa_id`.
4. **`service_role` fora do Supabase** — F01 exige `SUPABASE_SERVICE_ROLE_KEY` como variável do n8n
   (f01:68,99) só para geocodificar. O `n8n/README.md` (seção "Depois de importar") não lista essa variável,
   nem `N8N_API_KEY`/`B24_TOKEN` pelo nome.
5. **Respostas/URLs erradas** — F01 responde `quotationId` de `$json` do nó Bitrix24 (f01:229) → sempre
   vazio; F03 dispara o F04 em host fixo `webhook.atomicabr.com.br` (f03:187) enquanto o bootstrap usa
   `n8n.atomicabr.com.br` (f00:42).
6. **App cego** — pedido criado pelo F02 vai direto à Lalamove, sem passar por `lalamove-api` nem gravar
   `lalamove_orders`; só aparece no app se o webhook da Lalamove apontar para a edge (ver L1).
7. **Referência quebrada** — `supabase/functions/_shared/security.ts` é citado como "referência viva do
   HMAC" em `n8n/README.md:8`, `docs/integracoes/README.md:26` e `docs/agentes/lalamove-api.md:48`, mas não
   existe (`ls` → No such file). Os arquivos reais: `lalamove-webhook/security.ts` e `lalamove-api/signature.ts`.

---

## 2. Lalamove API v3 — previsto × implementado

| Endpoint (doc `LALAMOVE_API_V3.md`) | Edge (`lalamove-api/index.ts`) | Chamador no front |
|---|---|---|
| `GET /v3/cities` (city info/serviços) | `cities` :311-313, :765 | `useLalamove.ts`, `lalamove-api.ts`, gateway `cities`/`test` |
| `POST /v3/quotations` | `quotation` :317-355, :770 | `NewOrderDialog.tsx`, gateway `quote` |
| `GET /v3/quotations/{id}` | `get-quotation` :358-360, :786 | **nenhum** |
| `POST /v3/orders` | `order` :364-406, :799 | `NewOrderDialog.tsx`, gateway `order_create` |
| `GET /v3/orders/{id}` (+POD/POP) | `get-order`/`fetch-order`/`fetch-orders-bulk` :409-411, :913-946 | `FetchOrderDialog.tsx:30`, `ImportCSVDialog.tsx:121` |
| `PATCH /v3/orders/{id}` (editar) | `edit-order` :419-421, :984-996 | **nenhum** — `OrderDetailModal.tsx:202` só calcula o veredito `edit`, não há ação |
| `DELETE /v3/orders/{id}` (cancelar) | `cancel` :414-416, :1000 | `OrderDetailModal.tsx:158` |
| `POST /v3/orders/{id}/priority-fee` | `priority-fee` :425-427, :1089 | `OrderDetailModal.tsx:176` |
| `GET /v3/orders/{id}/drivers/{id}` | `get-driver` :433-436, :1182 | gateway `driver_location` |
| `DELETE /v3/orders/{id}/drivers/{id}` (troca) | `change-driver` :439-451, :1203 | `OrderDetailModal.tsx:119` |
| `PATCH /v3/webhook` | `set-webhook` :457-459, :1263-1274 (admin) | **nenhum** (sem tela; não grava `lalamove_webhook_config`) |
| Market | header `Market` em toda chamada (não há endpoint próprio na v3) | — |

Webhooks tratados em `lalamove-webhook/index.ts`: `DRIVER_ASSIGNED`/`DRIVER_CHANGED` :589-590,
`ORDER_STATUS_CHANGED` :754, `ORDER_PICKED_UP` :792, `ORDER_COMPLETED` :803, `ORDER_CANCELLED/CANCELED` :814-815,
`DRIVER_LOCATION_UPDATED` :828, `POD_STATUS_CHANGED` :895, `POP_STATUS_CHANGED` :969,
`DELIVERY_CODE_STATUS_CHANGED` :1014, `ORDER_REPLACED` :1037, `ORDER_EDITED` :1113, `ORDER_CREATED` :1152,
`ORDER_AMOUNT_CHANGED` :1179, `WALLET_BALANCE_CHANGED` :1210 (só alerta < 50). Cobertura de código completa.

Lacunas:
- **L1 — URL de webhook única e disputada.** A conta Lalamove aceita uma URL (`PATCH /v3/webhook`; `GET` = 405,
  `LALAMOVE_API_V3.md:546`). O repo mantém dois receptores: edge `lalamove-webhook` e n8n F03
  (`/webhook/lalamove-eventos`). `set-webhook` não persiste a URL (`lalamove-api/index.ts:1263-1274`, `grep
  lalamove_webhook_config supabase/functions` → 0) e não há tela. Qual URL está ativa: NÃO VERIFICADO.
- **L2 — Edição de pedido sem UI**: backend pronto, nenhum chamador (`grep edit-order src` → 0).
- **L3 — `get-quotation` sem chamador; gateway incompleto**: `lalamove-gateway/route.ts:77-160` não roteia
  `edit-order`, `get-quotation`, `change-driver`, `fetch-order`, `set-webhook`; o front chama `lalamove-api`
  direto (`OrderDetailModal.tsx:119,158,176`, `FetchOrderDialog.tsx:30`), contrariando a regra 2 de
  `docs/agentes/lalamove-api.md:28`.
- **L4 — Doc de eventos errada**: `LALAMOVE_API_V3.md:548-561` lista status (`ASSIGNING_DRIVER`, `ON_GOING`…)
  como eventos de webhook; a edge trata `ORDER_STATUS_CHANGED` com status no corpo. Foi dessa confusão que saiu
  o vocabulário inexistente do F03.

---

## 3. Mapbox / Google (geo-gateway)

- `geo-gateway/index.ts` despacha 14 ações (`ACTION_FUNCTION` :34-38). Mapbox suporta 11 funções
  (`providers/mapbox.ts:64-66`), Google 7 incluindo `validate` (`providers/google.ts:62-64`). `snap`,
  `isochrone`, `optimization`, `tilequery` são Mapbox-only, como diz o `GEO_PENDENCIAS.md`.
- Servidor usa `MAPBOX_SERVER_TOKEN ?? MAPBOX_ACCESS_TOKEN` (`geo-gateway/index.ts:29`): sem o `sk.`, o tráfego
  de servidor sai com o `pk.` público (já catalogado).
- `GEO_PENDENCIAS.md` desatualizado (Google/mapbox-proxy/CI) — já catalogado. 3º provedor (etapa 82): não
  implementado, sem demanda declarada.
- Nenhuma chamada direta a `api.mapbox.com` no front (só `geo-admin` Tokens API). Google Maps JS é carregado no
  front com chave de browser (`useGoogleMapsLoader.ts:87`) — fora do gateway por natureza (renderização).

## 4. Zapp / WhatsApp / SMS

- `send-notification` usa Zapp se `ZAPP_*` existir e cai para Evolution caso contrário
  (`send-notification/index.ts:1205-1247`); `docs/agentes/mensageria.md:12` diz "Zapp por padrão".
- SMS imediato ligado (`dispatchSms`, `send-notification/index.ts:31,1307`; `_shared/channels/sms.ts:247-257`
  comtele/zenvia). Fallback temporizado: `router.ts` (`resolveChannels`, `shouldFallback`, `suppressionReason`,
  `applyQuietHours`) sem chamador fora de testes — já catalogado.
- `zapp-callback` ausente de `supabase/config.toml` → `verify_jwt` default true; callback do Zapp sem JWT morre
  em 401 — já catalogado.
- `mensageria.md:122-131` ("O que ainda não existe") contradiz `src/App.tsx:201` (rota `/settings/messaging`),
  `sidebar-config.ts:81` e a migration `20261126120000_messaging_foundation.sql` (cria `messaging_settings`,
  `message_templates`, `notification_routes`, `messaging_usage`, lidas em `_shared/messaging/registry.ts:147-236`) —
  já catalogado.

## 5. Bitrix24 — candidato a descomissionamento

Pegada no repo: edges `bitrix24-sync` (448 linhas) e `bitrix24-process-queue` (350), `_shared/bitrix24-domain.ts`
e `_shared/bitrix24-token.ts`, `job-worker/index.ts:164-165` (invoca `bitrix24-sync`), canal Bitrix24 em
`send-notification/index.ts:968-985`, rota `/bitrix24` (`src/App.tsx:197`) e menu (`sidebar-config.ts:79`),
25 arquivos em `src/` e 29 migrations citando bitrix, `[functions.bitrix24-sync]` em `config.toml:78-79`, e os
5 fluxos n8n. Secrets lidos: `BITRIX24_CLIENT_ID`, `BITRIX24_CLIENT_SECRET`, `BITRIX24_DOMAIN`. Segundo a
auditoria de 05/12 a integração nunca foi ativada (0 tokens, 0 sync). Recomendação: plano de remoção em uma PR
de código (edges, tela, canal, job) + migration de DROP (exige dono) — sem investir em correção.

---

## Achados (resumo)

| # | Sev | Status | Achado | Já catalogado |
|---|---|---|---|---|
| 1 | alta | candidato_descomissionamento | n8n: segredos como `{{ $env }}` dentro de JS → fluxos inoperantes | — |
| 2 | alta | candidato_descomissionamento | n8n F01/F02/F04 webhooks sem autenticação (F02 cria pedido pago) | — |
| 3 | media | candidato_descomissionamento | n8n F03: 200 antes de validar, 401 é noOp, assinatura/eventos fora da v3 | F01/F02 do n8n como chamadas finas… |
| 4 | media | candidato_descomissionamento | n8n F01 exige service_role no n8n; variáveis não documentadas | — |
| 5 | media | candidato_descomissionamento | Pedidos do F02 não entram em `lalamove_orders`; nada no repo dispara os webhooks | — |
| 6 | baixa | candidato_descomissionamento | F01 responde quotationId vazio; F03 usa host fixo diferente do bootstrap | — |
| 7 | baixa | implementado_com_falha | Docs apontam `_shared/security.ts` inexistente | — |
| 8 | alta | parcial | URL de webhook Lalamove disputada (edge × n8n F03), não persistida nem visível | Webhook Lalamove praticamente sem tráfego real em produção |
| 9 | media | parcial | Editar pedido (PATCH) sem UI | — |
| 10 | baixa | parcial | `get-quotation` sem chamador; gateway não cobre todas as ações | — |
| 11 | baixa | implementado_com_falha | `LALAMOVE_API_V3.md` lista status como eventos de webhook | — |
| 12 | alta | implementado_com_falha | zapp-callback sem verify_jwt=false | Edge zapp-callback autenticada por HMAC |
| 13 | alta | codigo_morto | Fallback temporizado WhatsApp→SMS | Fallback temporizado WhatsApp→SMS sem consumidor |
| 14 | baixa | implementado_com_falha | mensageria.md desatualizado + "Zapp por padrão" | Runbook docs/agentes/mensageria.md |
| 15 | alta | parcial | geo-gateway sem `sk.` Mapbox | Secrets Mapbox no Supabase (SERVER_TOKEN, TOKENS_API_TOKEN, USERNAME) |
| 16 | baixa | implementado_com_falha | GEO_PENDENCIAS.md desatualizado | Lista do que ficou off/para depois (GEO_PENDENCIAS.md) |
| 17 | media | candidato_descomissionamento | Integração Bitrix24 (edges, tela, canal, job, migrations) | Integração Bitrix24 nunca ativada (sem credenciais OAuth, sem tokens, sem sync, fila só manual) |
