# Plano Mensageria aos Motoristas — Zapp Web V2 (WhatsApp) + SMS × Lalamove V2 — 150 etapas (22/11/2026)

Base verificada: repo `adm01-debug/Lalamove_V2` @ `83fe5ba`, repo `adm01-debug/Zapp_Web_V2` @ `main` (22/11/2026),
banco Lalamove `iecgydonctmabiijadsf` e banco Zapp `tnnnlkbymytvtqngbbqh` (leitura).

**Objetivo de negócio:** o Lalamove V2 conversa com o motorista de aplicativo durante todo o ciclo do pedido
(atribuição → coleta → entrega → comprovante) pelo **WhatsApp oficial da Promo Brindes via Zapp Web V2**, com
**SMS como contingência** (e como canal principal em evento crítico), e toda resposta do motorista volta para
o pedido e para a fila de atendimento humano no Zapp. O mesmo transporte serve fornecedor (coleta), cliente
(entrega) e equipe interna — o plano do Google Maps (etapas 55–70) já consome este canal.

**Fora de escopo:** ingestão da posição do motorista (UAPI — outro chat) e camada de mapas (planos Google/Mapbox).

Legenda: **[L]** = repo Lalamove_V2 · **[Z]** = repo Zapp_Web_V2 · **[D]** = decisão/ação do dono ·
🔒 = PR fica aberta para o dono (DDL em produção, segredo, CI, custo) · cada etapa tem checklist e **Evidência**
(o que prova que está pronta). Ao concluir uma etapa, marque `[x]` na mesma PR que a entregou.

---

## 1. Estado real em 22/11/2026 (o ponto de partida)

| # | Achado | Evidência |
|---|---|---|
| A1 | O Lalamove **já escolhe o Zapp como canal preferencial** de WhatsApp quando `ZAPP_API_URL`/`ZAPP_API_KEY` existem; senão cai no Evolution direto | `supabase/functions/send-notification/index.ts:680` (`zappChannelFromEnv()`) |
| A2 | O cliente Zapp do Lalamove chama `POST {ZAPP_API_URL}/messages/send-text` e `/messages/send-media` com `Authorization: Bearer` | `supabase/functions/_shared/channels/zapp.ts:67` e `:118` |
| A3 | **Esse endpoint não existe no Zapp.** Nenhuma das 93 edge functions tem a rota; a API pública está desligada | Zapp `supabase/functions/public-api/index.ts:7` → `410 Public API is disabled` |
| A4 | Todo envio do Zapp exige **usuário humano logado** | Zapp `evolution-api/index.ts:93-99` (JWT obrigatório); `enqueue_outbound_message` exige `auth.role()='authenticated'` + permissão `send_messages`; `message-delivery` usa `requireAuth` e `agent_id` do perfil |
| A5 | Nenhum segredo de WhatsApp/SMS no Lalamove: faltam `ZAPP_*`, `EVOLUTION_*`, `SMS_*` → hoje **nenhum WhatsApp sai** | `list_secrets` do projeto `iecgydonctmabiijadsf` (18 secrets, nenhum de mensageria) |
| A6 | Nenhuma notificação jamais foi registrada | `select count(*) from alerts_sent` → 0 linhas |
| A7 | SMS não existe em nenhum dos dois sistemas. No Lalamove há colunas `notify_sms`/`sms_numbers` em `alert_configurations` e normalização de telefone para `sms`, mas o despacho não tem o caso `sms` → `Unsupported channel` | `send-notification/index.ts:244-257` (switch sem `sms`), `:376` |
| A8 | Opt-out **quebrado em produção**: a migration existe no repo, mas a tabela `notification_optouts` e a RPC `is_phone_opted_out` não existem no banco; o código loga erro e envia mesmo assim (fail-open) | `supabase/migrations/20261123200000_optout_and_tracking_end.sql` (não aplicada); `send-notification/index.ts:347` |
| A9 | Telefones de motorista já chegam em E.164 (`+55…`, 13 dígitos) — 20 motoristas, 50 pedidos | `drivers.phone` formato `+9999999999999`; `lalamove_orders.driver_phone` existe |
| A10 | O Zapp tem 2 conexões: "Promo Brindes WhatsApp" (`connected`, saúde `degraded`) e "[E2E] Conexão WhatsApp Teste" (`disconnected`) — **um único número para comercial + logística** | `whatsapp_connections` (Zapp) |
| A11 | O Zapp já tem peças reaproveitáveis: fila de entrega com lease/idempotência (`claim_outbound_message`, `complete_outbound_message`, `client_message_id`), reconciliação de efeito incerto, pausa automática da instância em 429, `outbox_events`, `queues`, `talkx_blacklist`, `talkx_optout_keywords`, `message_templates`, tipos `buttons`/`list`/`poll`/`location`/`contact` | Zapp `message-delivery/index.ts`, tabelas listadas no banco Zapp |
| A12 | Tipos de alerta já existentes no Lalamove: `DRIVER_ASSIGNED`, `DRIVER_APPROACHING_PICKUP/DELIVERY`, `DRIVER_ARRIVED_PICKUP/DELIVERY`, `ETA_DELAY`, `DRIVER_STOPPED`, `ROUTE_DEVIATION`, `MISSING_POD`, `ORDER_CANCELLED`, `SUPPLIER_DELAY_NOTICE`… | `alert_configurations` (16 tipos) |
| A13 | Eventos de webhook Lalamove tratados: `ORDER_STATUS_CHANGED`, `DRIVER_ASSIGNED`, `ORDER_REPLACED`, `ORDER_EDITED`, `POD_STATUS_CHANGED`, `ORDER_AMOUNT_CHANGED`, `WALLET_BALANCE_CHANGED` | `supabase/functions/lalamove-webhook/index.ts:375` |
| A14 | PRs abertas no Lalamove que tocam notificação: #226 (ETA_DELAY/parada), #267 (canal interno Slack) — este plano não conflita, mas as etapas 88–112 dependem delas mergeadas | `github_list_pull_requests` |

## 2. Arquitetura alvo

```
                 ┌──────────────────────── Lalamove V2 (iecgydonctmabiijadsf) ────────────────────────┐
 webhook v3 ───► │ lalamove-webhook / geo_evaluate_tracking / check-driver-alerts                     │
 (Lalamove)      │        │ evento (pedido, papel, destinatário)                                       │
                 │        ▼                                                                            │
                 │ send-notification ──► _shared/messaging (roteador evento×papel, idempotência,       │
                 │                        opt-out, silêncio, teto de custo, fallback temporizado)      │
                 │        │ WhatsApp                         │ SMS                                     │
                 │        ▼                                  ▼                                         │
                 │  canal Zapp (zapp.ts)               canal SMS (provedor Z2)                         │
                 │        │                                  │            ▲ DLR / resposta             │
                 │  ledger notification_messages ◄── zapp-callback ◄──┐   └── sms-callback             │
                 └────────┼──────────────────────────────────────────┼─────────────────────────────────┘
                          │ Bearer zik_… (M2M)                       │ HMAC (status + respostas)
                 ┌────────▼────────────── Zapp Web V2 (tnnnlkbymytvtqngbbqh) ─┼────────────────────────┐
                 │ integration-messages ─► enqueue_integration_message ─► messages (fila com lease)    │
                 │        │                                   │                                       │
                 │        ▼                                   ▼                                       │
                 │ integration-delivery-worker ─► Evolution GO ─► número de LOGÍSTICA (Z1)            │
                 │ whatsapp-webhook (status/inbound) ─► outbox_events ─► integration-callbacks ───────┘
                 │ fila "Logística" no inbox: operador vê e responde a conversa do motorista          │
                 └────────────────────────────────────────────────────────────────────────────────────┘
```

Princípios: (1) **o Zapp é o único dono do WhatsApp** — o Lalamove nunca fala com a Evolution em produção;
(2) toda mensagem vira conversa no inbox do Zapp (atendimento humano vê tudo); (3) idempotência ponta a ponta por
`client_message_id`; (4) nenhum reenvio cego em resultado ambíguo (regra PD-79/IA-047 do Zapp); (5) canal caiu →
fallback para SMS automático, nunca silêncio; (6) motorista com pedido ativo **não** entra em horário de silêncio.

## 3. Decisões do dono (Z1–Z12)

| # | Decisão | Recomendação técnica | Por quê |
|---|---|---|---|
| Z1 | Número de WhatsApp **dedicado à logística** (chip novo) ou o mesmo do comercial | **Dedicado** | Mandar mensagem a dezenas de números desconhecidos por WhatsApp Web (Evolution GO, API não oficial) é o padrão que leva a banimento; com número separado, um bloqueio não derruba o atendimento comercial. O Zapp já é multi-conexão (E15) |
| Z2 | Provedor de SMS | Abstração + 1 provedor nacional (Zenvia, Comtele ou equivalente) escolhido por custo/segmento e DLR por webhook | Custo por mensagem é decisão de negócio; a interface permite trocar sem refazer |
| Z3 | SMS só como contingência ou também principal em evento crítico | Contingência + principal em `ORDER_CANCELLED` e troca de motorista | Cancelamento não pode depender de o motorista abrir o WhatsApp |
| Z4 | Quem atende as respostas dos motoristas no Zapp e em que horário | Fila "Logística" no Zapp, horário comercial; fora dele auto-resposta com telefone de plantão | Resposta sem dono vira motorista parado |
| Z5 | Teto mensal de gasto (SMS) | Valor fixo em R$ com alerta em 80 % e corte em 100 % (exceto críticos) | Mesmo modelo do `geo_budget` |
| Z6 | Ledger de mensagens novo ou estender `alerts_sent` | Tabela nova `notification_messages` e `alerts_sent` mantida por compatibilidade | `alerts_sent` não tem id do provedor, status de entrega, custo nem direção |
| Z7 | Botões interativos | Texto com respostas numeradas ("responda 1, 2 ou 3") como padrão; botões/lista só após teste no número real | Botões via WhatsApp Web não renderizam em todos os aparelhos |
| Z8 | Retenção (LGPD) | Conteúdo 90 dias; metadados (status, horário, custo) 5 anos; telefone mascarado em log | Base legal = execução de contrato de transporte; minimização |
| Z9 | Horário de silêncio para motorista | Isento enquanto houver pedido ativo; fornecedor/cliente seguem `geo_defaults` (07–20 h) | O motorista está trabalhando naquele momento |
| Z10 | Quem pode enviar mensagem manual ao motorista pelo Lalamove | `operator` ou acima | Mesmo RBAC das telas de pedido |
| Z11 | Mensagem automática de avaliação ao final | Desligada no piloto | Evita ruído antes de medir |
| Z12 | Aplicar a migration pendente de opt-out (A8) | Aplicar já (etapa 1) | Hoje quem pede para sair continua recebendo |

## 4. Catálogo de mensagens ao motorista (M1–M12)

| Código | Gatilho | Canal padrão | Conteúdo essencial | Pede resposta |
|---|---|---|---|---|
| M1 | `DRIVER_ASSIGNED` | WhatsApp → SMS | Identificação Promo Brindes, pedido interno, endereço/janela da coleta, responsável, instruções (portaria, doca, volumes, NF), link de rota | — |
| M2 | M1 + 2 min | WhatsApp | "Confirma que está a caminho? 1 = sim · 2 = problema" | Sim (timeout → alerta interno) |
| M3 | junto do M1 | WhatsApp | Localização da coleta + cartão de contato do responsável | — |
| M4 | `DRIVER_ARRIVED_PICKUP` | WhatsApp | Procurar X, conferir volumes/NF, código do pedido | 1 = coletado · 2 = problema |
| M5 | `PICKED_UP` | WhatsApp → SMS | Endereço/recebedor/horário da entrega, comprovante obrigatório se `requires_pod` | — |
| M6 | parada concluída (multi-parada) | WhatsApp | Próxima parada (endereço, contato) | — |
| M7 | `ORDER_EDITED` | WhatsApp + SMS | O que mudou (antes → depois) | 1 = ciente |
| M8 | `ORDER_CANCELLED` / troca de motorista | **SMS + WhatsApp** | "Pedido X cancelado — não siga para a coleta" | — |
| M9 | `MISSING_POD` | WhatsApp | Lembrete do comprovante (foto + nome do recebedor) | Foto |
| M10 | `ETA_DELAY` / `DRIVER_STOPPED` / `ROUTE_DEVIATION` | WhatsApp | "Está tudo bem? 1 = trânsito · 2 = problema no veículo · 3 = endereço errado" | Sim |
| M11 | pedido agendado (`scheduled_at` − 30 min) | WhatsApp → SMS | Lembrete da coleta | 1 = confirmado |
| M12 | `COMPLETED` | WhatsApp | Agradecimento; encerra a correlação | — |

---

## Bloco 0 — Pré-requisitos e decisões (1–10)

### 1 — [L] Aplicar a migration de opt-out pendente 🔒
- [x] Aplicar `supabase/migrations/20261123200000_optout_and_tracking_end.sql` pelo fluxo de `docs/agentes/banco.md`
- [x] Conferir `notification_optouts` e `is_phone_opted_out` no banco
  - **Auditado 2026-11-23 21:15 UTC (sessão fa722515)** por consulta real ao banco de producao (`/v1/projects/iecgydonctmabiijadsf/database/query`):
    - ledger `supabase_migrations.schema_migrations` contem `20261123200000` (migration ja aplicada, nao pendente)
    - `notification_optouts` existe, `relrowsecurity = true`, 2 policies; `is_phone_opted_out(p_phone text)` existe
    - `notification_messages` (32 colunas), `message_templates` (13), `notification_routes` (9) existem com RLS
    - funcoes `notification_messages_scrub_bodies` (retencao) e `notification_messages_touch` presentes
    - indices conferidos: `(order_id, created_at DESC)`, `unique(client_message_id)` partial, `unique(provider, provider_message_id)` partial, `(status) WHERE status in ('queued','sent')`, alem de `(driver_id, created_at DESC)` e `(recipient_phone, created_at DESC)`
    - cron `notification_messages_scrub_bodies` agendado `25 4 * * *` (diario) confirmado em `cron.job`
- **Evidência:** `select to_regclass('public.notification_optouts')` não nulo; log do `send-notification` sem `Opt-out check failed`

### 2 — [D] Decidir Z1 (número dedicado de logística) 🔒
- [ ] Dono decide e providencia o chip/linha
- [ ] Registrar a decisão neste arquivo (tabela Z)
- **Evidência:** linha Z1 marcada como decidida, com data

### 3 — [Z] Conectar o número de logística no Zapp
- [ ] Nova linha em `whatsapp_connections` ("Promo Brindes Logística") com instância Evolution GO própria e token no Vault (E18/E19)
- [ ] Não marcar como `is_default` (o comercial continua padrão)
- [ ] `connection-health-check` cobrindo a nova conexão
- **Evidência:** `status='connected'`, `health_status='healthy'` por 24 h

### 4 — [D] Decidir Z2/Z3 e contratar o provedor SMS 🔒
- [ ] Comparar custo por segmento, DLR por webhook, resposta (two-way), remetente, SLA
- [ ] Contratar conta e gerar credencial (fica com o dono até a etapa 122)
- **Evidência:** provedor e preço registrados na tabela Z

### 5 — [D] Decidir Z4 (atendimento das respostas)
- [ ] Definir equipe e horário da fila "Logística" no Zapp
- [ ] Telefone de plantão para a auto-resposta fora do horário
- **Evidência:** Z4 preenchido; membros conhecidos para a etapa 66

### 6 — [D] Decidir Z5 (teto mensal) e Z8 (retenção)
- [ ] Teto em R$ e limiares 80/100 %
- [ ] Prazos de retenção de conteúdo e metadados
- **Evidência:** Z5 e Z8 preenchidos

### 7 — [L] Inventário de telefones de motorista
- [x] Medir % de `drivers.phone` e `lalamove_orders.driver_phone` em E.164 válido, nulos e mascarados
- [x] Identificar a origem de cada um (webhook v3 `DRIVER_ASSIGNED` vs UAPI)
- **Evidência:** tabela de qualidade anexada à PR (contagens por categoria)
  **Medição (15/12/2026, produção, só agregados — nenhum telefone lido):**

  | Coluna | Total | E.164 válido (`+55` + 10–11 dígitos) | Nulo/vazio | Mascarado (`*`) |
  |---|---|---|---|---|
  | `drivers.phone` | 20 | 20 (100%) | 0 | 0 |
  | `lalamove_orders.driver_phone` | 50 | 0 | 50 (100%) | 0 |

  **Origem:** `drivers.phone` é escrito em dois lugares — `lalamove-webhook` case `DRIVER_ASSIGNED` (`normalizePhone` antes de gravar, e só atualiza quando muda) e `lalamove-api` (`syncOrderToDatabase`/`upsertOrderToDatabase`, upsert de `drivers` após `getDriver`). `lalamove_orders.driver_phone` **só** era escrito pelo webhook; `lalamove-api` apenas anulava na troca de motorista.
  **Causa dos 50/50 nulos:** pedido que nasce ou atualiza pela UAPI nunca recebia `driver_phone` — só o webhook preenchia. E o upsert de `drivers` da UAPI gravava `phone` cru e mandava `phone: null` quando a resposta não trazia número, apagando o telefone que o webhook já tinha normalizado.
  **Correção:** `lalamove-api` passou a normalizar o telefone antes do upsert (import de `_shared/phone.ts`), a incluir `phone` no upsert **só** quando normaliza (sem número a coluna não é tocada, nada é apagado) e a preencher `order.driver_phone` nos dois caminhos de sincronização. Os 20 registros de `drivers` já estão em conformidade; os pedidos antigos com `driver_phone` nulo se corrigem nos próximos syncs que trouxerem `driverId`.

### 8 — [L] Mergear as dependências de notificação
- [x] Acompanhar #226 (ETA_DELAY/parada) e #267 (canal interno) até merge pelo dono
- **Evidência:** ambas mergeadas antes do Bloco 8
  **Evidência:** #226 (`feat: avanco de parada, alerta ETA_DELAY e harness SQL do geo`) mergeada em 22/11/2026 13:27 e #267 (`feat: aviso de aproximacao tambem chega na equipe interna`) mergeada em 22/11/2026 13:27 — ambas antes do Bloco 8 deste plano (que começou em 26/11/2026, com a migration `messaging_foundation`).

### 9 — [x] ADR "Zapp como gateway único de WhatsApp"
- [x] `docs/adr/006-zapp-gateway-mensageria.md` com contexto (A1–A14), decisão, consequências
- **Evidência:** `docs/adr/006-zapp-gateway-mensageria.md` criado e citado em `docs/agentes/regras-dominio.md` > Alertas e notificações

### 10 — [L][Z] Mapa de responsabilidades por repositório
- [x] Lado Lalamove: `docs/integracoes/zapp-lalamove.md` (donos por assunto, contrato, invariantes, diagnóstico de "não chegou") + linha em `docs/integracoes/README.md`
- [ ] Lado Zapp: registrar a seção de integrações no `AGENTS.md` do outro repositório (fora deste repo)
- **Evidência:** seção existe no repositório Lalamove; lado Zapp pendente

## Bloco 1 — Contrato Lalamove ⇄ Zapp (11–20)

### 11 — [Z] Especificação OpenAPI da API de mensageria
- [x] `docs/integracoes/zapp-messaging-api.yaml`: rotas, autenticação, corpos, erros, callbacks
- [x] Manter os caminhos que o Lalamove já usa (`/messages/send-text`, `/messages/send-media`) sob a função `integration-messages` → `ZAPP_API_URL = https://tnnnlkbymytvtqngbbqh.supabase.co/functions/v1/integration-messages`
- **Evidência:** `npx @redocly/cli lint docs/integracoes/zapp-messaging-api.yaml` →
  "Your API description is valid" (OpenAPI 3.1.0, 7 rotas, 5 schemas, `webhooks` e `x-error-actions`)

### 12 — [Z][L] Envelope de envio
- [x] Campos: `number`, `text`, `client_message_id` (UUID, obrigatório), `correlation {source, order_id, event, role, recipient_ref}`, `expires_at`, `priority`, `instance` (opcional; o padrão vem do cliente)
- **Evidência:** schema `Envelope` no YAML com os 6 campos e o objeto `correlation`
  (`source`, `order_id`, `event`, `role`, `recipient_ref`); redocly valida

### 13 — [Z] Tipos suportados
- [x] `send-text`, `send-media` (imagem/documento), `send-location`, `send-contact`, `send-choice` (botões/lista com fallback numerado — Z7)
- **Evidência:** rotas `/messages/send-text`, `send-media`, `send-location`, `send-contact`,
  `send-choice` no YAML, cada uma com corpo e limites; redocly valida

### 14 — [Z][L] Códigos de erro estáveis
- [x] Reaproveitar `DeliveryErrorCode` do Zapp (`invalid_number`, `instance_unavailable`, `rate_limited`, `receipt_unconfirmed`, `provider_rejected`, `media_invalid`) + `recipient_blocked`, `recipient_opted_out`, `expired`, `unauthorized`, `forbidden_connection`
- [x] Tabela "código → ação no Lalamove" (fallback SMS, retry, desistir, alerta interno)
- **Evidência:** schema `ErrorCode` + `x-error-actions` (código → ação no Lalamove) no YAML;
  redocly valida

### 15 — [Z] Callback de status
- [x] `POST {callback_url}` com `event: message.status`, `status ∈ queued|sent|delivered|read|failed|uncertain`, `code`, `occurred_at`, `sequence`
- [x] Assinatura `X-Zapp-Signature: t=<ts>,v1=<hmac_sha256>` e janela anti-replay de 5 min
- **Evidência:** `webhooks` do YAML com `message.status`, `X-Zapp-Signature: t=…,v1=…`
  e janela de 5 min; redocly valida

### 16 — [Z] Callback de resposta (inbound)
- [x] `event: message.inbound` com texto, id do botão/opção, mídia (URL assinada 24 h), localização, `in_reply_to` (`client_message_id`) e `correlation` resolvida
- **Evidência:** `webhooks` do YAML com `message.inbound` (texto, opção, mídia,
  localização, `in_reply_to` + `correlation`); redocly valida

### 17 — [Z] Idempotência
- [x] Mesmo `client_message_id` do mesmo cliente → `200 {idempotent:true, message_id, status}`; corpo diferente com o mesmo id → `409 idempotency_conflict`
- **Evidência:** `client_message_id` obrigatório no schema `Envelope` e resposta
  `idempotent`/`409 idempotency_conflict` documentadas no YAML; redocly valida

### 18 — [Z] Versionamento
- [x] Header `X-Api-Version: 1` (ausente = 1); mudança incompatível só em versão nova
- **Evidência:** `info.version: 1` e o scheme `ApiVersion` no YAML (todas as operações e os 5
  callbacks); `API_VERSION = "1"` enviado em `_shared/channels/zapp.ts` (direto e porta única) e
  ecoado por `zapp-callback/index.ts`; checagem C8 em `scripts/ci/contrato-zapp.mjs`

### 19 — [Z][L] Testes de contrato compartilhados
- [~] JSON Schema do envelope copiado nos dois repos com hash conferido no CI (Lalamove: job `Deno Contract Tests`)
- **Evidência:** teste falha se o schema divergir
  **Estado real (27/12/2026):** metade Lalamove fechada. `scripts/ci/contrato-zapp.mjs`
  (dependência zero, 14 testes em `contrato-zapp.unit.mjs`) confere em todo push, no job
  `Deno Contract Tests`: C1 eventos do YAML == `CALLBACK_EVENTS`; C2 enum de status ==
  `PROVIDER_STATUSES`; C3 enum de `ErrorCode` == chaves de `ERROR_CODE_ACTIONS`; C4
  `x-error-actions` == ações do código; C5 `x-http-status-map` == switch de
  `errorCodeFromResponse`; C6 todo webhook declara `required: [event, data]`; C7 SHA-256 de
  `docs/integracoes/zapp-messaging-api.yaml` == `CONTRATO_SHA256` (`465c2adc…2d17`); C8 `info.version`
  do YAML == `API_VERSION` do canal e do callback (etapa 18). O número
  em C7 é o que o lado Zapp fixa na cópia dele — mudar o contrato exige bump do pin + aviso no
  mesmo PR. **Falta:** o mesmo pin no CI do Zapp Web V2 (outro repositório).

### 20 — [Z] Limites
- [ ] Texto ≤ 4096; mídia ≤ 5 MB; 60 req/min por cliente; 1 mensagem/10 s por destinatário
- **Evidência:** limites no YAML e aplicados nas etapas 26 e 46

## Bloco 2 — Zapp: autenticação máquina-a-máquina (21–32)

### 21 — [Z] Tabela `integration_clients` 🔒
- [ ] `id, name, key_prefix, key_hash, scopes text[], allowed_connection_ids uuid[], default_connection_id, callback_url, callback_secret_id (Vault), rate_limit_per_min, is_active, created_by, created_at, last_used_at, revoked_at`
- [ ] RLS: só admin lê; escrita só via RPC
- **Evidência:** migration mergeada e aplicada; `db_list_policies` mostra a policy

### 22 — [Z] Geração e rotação de chave
- [ ] Chave `zik_<prefixo>_<segredo>` mostrada uma vez; banco guarda só SHA-256 com pepper do Vault
- [ ] Até 2 chaves ativas por cliente (rotação sem parada)
- **Evidência:** teste: chave correta passa, chave antiga revogada falha

### 23 — [Z] Escopos
- [ ] `messages:send`, `messages:read`, `contacts:upsert`, `health:read`
- **Evidência:** rota sem escopo → 403 `insufficient_scope`

### 24 — [Z] Restrição de conexão
- [ ] Cliente "Lalamove" só envia pelo número de logística (Z1); `instance` diferente → 403 `forbidden_connection`
- **Evidência:** teste com conexão comercial recusada

### 25 — [Z] Origem permitida
- [ ] Opcional: lista de IPs/hosts; padrão aceita só chamadas servidor-a-servidor (sem CORS de navegador)
- **Evidência:** `OPTIONS` de origem de navegador sem `Access-Control-Allow-Origin`

### 26 — [Z] Rate limit por cliente
- [ ] Reaproveitar `edge_rate_limits`/`rate_limit_configs` com chave `integration:<client_id>`
- **Evidência:** 61ª requisição no minuto → 429 `rate_limited`

### 27 — [Z] Perfil de sistema "Integração Lalamove"
- [ ] Linha em `profiles` não-humana (sem login), `is_active=true`, permissão `send_messages`, usada como `agent_id` das mensagens de integração
- **Evidência:** mensagens da integração aparecem no inbox com autor "Integração Lalamove"

### 28 — [Z] Auditoria
- [ ] `integration_audit_log`: cliente, rota, status HTTP, código, latência, `client_message_id` — sem telefone nem texto
- **Evidência:** linhas gravadas em cada chamada; nenhuma coluna com conteúdo pessoal

### 29 — [Z] Tela de integrações no Zapp
- [ ] Criar, revogar, rotacionar chave, ver uso e último acesso; MFA obrigatório
- **Evidência:** rota protegida + entrada no menu; teste de componente

### 30 — [Z] Segredo de callback
- [ ] Gerado por cliente, guardado no Vault, exibido uma vez
- **Evidência:** `vault.secrets` tem a entrada; tabela guarda só o id

### 31 — [Z] Kill switch
- [ ] `is_active=false` → 403 imediato e worker para de entregar mensagens pendentes do cliente
- **Evidência:** teste desligando o cliente com mensagem na fila

### 32 — [Z] Testes de segurança da autenticação
- [ ] Chave inválida, revogada, sem escopo, conexão proibida, corpo > limite, replay de callback
- **Evidência:** suíte Deno verde no CI do Zapp

## Bloco 3 — Zapp: envio (33–50)

### 33 — [Z] Edge `integration-messages`
- [ ] Roteamento por caminho, autenticação do Bloco 2, validação de schema (E45), resposta `202 {message_id, status:'queued'}`
- **Evidência:** chamada real com chave de teste devolve 202

### 34 — [Z] Resolução de contato
- [ ] Busca por `phone_search_digits`; cria se não existir com `contact_type='motorista'|'fornecedor'|'cliente'` (vindo de `correlation.role`), `lead_origin='lalamove'`, tags `['lalamove', <role>]`, `whatsapp_connection_id` = logística
- [ ] Nunca sobrescreve nome/dados de contato comercial existente
- **Evidência:** contato criado uma vez para 3 envios ao mesmo número

### 35 — [Z] Normalização de telefone BR
- [ ] DDI 55, 9º dígito de celular, contatos LID legados (`is_lid_legacy`)
- **Evidência:** testes com `(41) 99999-8888`, `+55 41 9 9999-8888`, `4199998888`

### 36 — [Z] Checagem "tem WhatsApp?"
- [ ] Consulta à Evolution antes do 1º envio ao número, cache de 7 dias no contato
- [ ] Sem WhatsApp → `422 invalid_number` em < 2 s (o Lalamove cai no SMS na hora)
- **Evidência:** número fixo de teste devolve `invalid_number`

### 37 — [Z] RPC `enqueue_integration_message` 🔒
- [ ] `SECURITY DEFINER`, `EXECUTE` só para `service_role`; grava em `messages` com `sender='agent'`, `agent_id` do perfil de sistema, `client_message_id`, `media_meta.integration = {client_id, correlation, expires_at}`
- [ ] Mesmas validações de tipo/mídia da `enqueue_outbound_message`
- **Evidência:** migration aplicada; chamada com `authenticated` → 42501

### 38 — [Z] Núcleo de entrega reutilizável
- [ ] Extrair de `message-delivery/index.ts` a função `deliverClaimedMessage(service, messageId, agentId)` sem mudar o comportamento do inbox
- [ ] `message-delivery` passa a chamar o núcleo (mesmos testes verdes)
- **Evidência:** suíte de `message-delivery` inalterada e verde

### 39 — [Z] `integration-delivery-worker`
- [ ] Tentativa imediata após o enqueue + varredura por cron a cada 1 min para pendentes
- [ ] Usa `claim_outbound_message` (lease 90 s), `mark_outbound_post_started`, `complete_outbound_message`
- **Evidência:** mensagem enfileirada vira `sent` sem ação humana

### 40 — [Z] `send-text`
- [ ] Texto com formatação WhatsApp (`*negrito*`), personalização já resolvida pelo Lalamove
- **Evidência:** mensagem recebida no aparelho de teste

### 41 — [Z] `send-media`
- [ ] Aceita data URL (PNG do mapa estático — etapa 68 do plano Google) ou URL https; sobe no bucket `whatsapp-media` e envia URL assinada
- **Evidência:** imagem do trajeto recebida com legenda

### 42 — [Z] `send-location`
- [ ] Coordenada + nome/endereço da coleta ou entrega
- **Evidência:** pin abre no Maps/Waze do aparelho

### 43 — [Z] `send-contact`
- [ ] Cartão do responsável pela coleta (nome, telefone, empresa)
- **Evidência:** cartão salvo pelo aparelho de teste

### 44 — [Z] `send-choice` com fallback numerado
- [ ] Padrão Z7: texto "responda 1, 2 ou 3"; botões/lista só se `capabilities.buttons=true` na conexão
- [ ] Guarda o mapa opção→id em `media_meta.integration.choices` para o inbound (etapa 63)
- **Evidência:** resposta "1" vira `choice_id` no callback

### 45 — [Z] Expiração
- [ ] `expires_at` vencido no momento do claim → não envia, status `failed`/`expired`
- **Evidência:** mensagem com `expires_at` no passado nunca chega ao provedor

### 46 — [Z] Ritmo anti-banimento
- [ ] Mínimo de 10 s entre mensagens ao mesmo número, teto por hora no número de logística (reaproveitar `talkx_connection_send_budget`), presença "digitando" curta
- **Evidência:** rajada de 5 mensagens sai espaçada; teto devolve `rate_limited`

### 47 — [Z] Instância pausada ou caída
- [ ] `isInstancePaused`/`auto_pause_instance` (429 do provedor pausa 30 min) → erro `instance_unavailable` + callback
- **Evidência:** com a instância pausada, callback chega e o Lalamove aciona SMS

### 48 — [Z] Primeira mensagem a número novo
- [ ] Prefixo de identificação "Promo Brindes — Logística" + "responda SAIR para não receber"
- **Evidência:** 1º envio a contato novo contém o prefixo; os seguintes não

### 49 — [Z] Bloqueios do Zapp
- [ ] `contacts.blocked_at`, `talkx_blacklist` → `recipient_blocked` sem enviar
- **Evidência:** teste com contato bloqueado

### 50 — [Z] Leitura e saúde
- [ ] `GET /messages/{id}` (status atual) e `GET /health` (estado da conexão de logística, fila pendente)
- **Evidência:** `/health` reflete `connected`/`degraded`/`disconnected` em tempo real

## Bloco 4 — Zapp: status e callbacks (51–62)

### 51 — [Z] Evento na outbox 🔒
- [ ] Trigger em `messages` (só linhas com `media_meta.integration`) grava em `outbox_events` a cada mudança de status
- **Evidência:** migration aplicada; mudança de status gera 1 linha

### 52 — [Z] Dispatcher `integration-callbacks`
- [ ] Cron 1 min + disparo imediato; assina HMAC; retry exponencial (1, 5, 15, 60 min); após 8 falhas → fila morta visível
- **Evidência:** callback chega no Lalamove; endpoint fora do ar acumula e depois entrega

### 53 — [Z] Mapa de status da Evolution
- [ ] `sent`/`delivered`/`read`/`failed` do `whatsapp-webhook` → status do contrato
- **Evidência:** "lido" no aparelho vira `read` no callback

### 54 — [Z] Resultado ambíguo
- [ ] `receipt_unconfirmed` → callback `uncertain`; o Lalamove **não** reenvia pelo WhatsApp (pode mandar SMS se o evento for crítico)
- **Evidência:** teste com 5xx simulado do provedor

### 55 — [Z] Falha definitiva
- [ ] Callback `failed` com `code` estável e mensagem fixa (sem corpo do provedor)
- **Evidência:** número inválido gera `failed/invalid_number`

### 56 — [Z] Ordem e duplicidade
- [ ] `sequence` crescente por mensagem; o receptor ignora sequência menor que a gravada
- **Evidência:** teste entregando `read` antes de `delivered`

### 57 — [Z] Painel de entregas por integração
- [ ] Volume, % entregue, % lido, falhas por código, fila morta — na tela da etapa 29
- **Evidência:** números batem com `select` em `messages`

### 58 — [Z] Alerta de taxa de falha
- [ ] Falha > 20 % em 15 min ou fila morta > 0 → alerta interno do Zapp
- **Evidência:** simulação dispara o alerta

### 59 — [Z] Canal caído proativo
- [ ] Conexão de logística sai de `connected` → callback `channel.status` para o Lalamove
- **Evidência:** desconectar a instância de teste gera o callback em < 2 min

### 60 — [Z] Retenção da outbox
- [ ] Expurgo de callbacks entregues > 30 dias
- **Evidência:** job agendado e contagem estável

### 61 — [Z] Testes do dispatcher
- [ ] Assinatura, retry, fila morta, ordem
- **Evidência:** suíte verde no CI do Zapp

### 62 — [Z] Documentação operacional
- [ ] `docs/integracoes/lalamove.md` no Zapp: como criar cliente, rotacionar chave, ler fila morta
- **Evidência:** arquivo mergeado

## Bloco 5 — Zapp: respostas do motorista e atendimento humano (63–72)

### 63 — [Z] Correlação do inbound
- [ ] No `whatsapp-webhook`, mensagem de contato com tag `lalamove` → busca a última mensagem de integração ao mesmo contato nas últimas 24 h → `correlation`
- [ ] Citação (reply) de uma mensagem específica tem prioridade sobre "a última"
- **Evidência:** resposta citando o M4 é correlacionada ao pedido certo mesmo com 2 pedidos no dia

### 64 — [Z] Encaminhar inbound ao Lalamove
- [ ] Callback `message.inbound` (etapa 16) para texto, opção, mídia e localização
- **Evidência:** resposta no aparelho aparece no ledger do Lalamove

### 65 — [Z] Opt-out por palavra-chave
- [ ] `SAIR`, `PARAR`, `CANCELAR` (reaproveitar `talkx_optout_keywords`) → marca o contato, confirma por mensagem e envia callback `contact.optout`
- **Evidência:** após "SAIR", novo envio devolve `recipient_opted_out`

### 66 — [Z] Fila "Logística"
- [ ] Criar a fila (`queues`) com membros da Z4; contatos `lalamove` caem nela; `whatsapp_connection_queues` liga a conexão de logística à fila
- **Evidência:** conversa de motorista atribuída à fila automaticamente

### 67 — [Z] Contexto do pedido no inbox
- [ ] Cartão lateral com pedido, status, coleta, entrega e link para o Lalamove (chamada de leitura ao Lalamove, etapa 96)
- **Evidência:** operador vê o pedido sem sair do Zapp

### 68 — [Z] Resposta humana também vai para o Lalamove
- [ ] Mensagem do operador para contato `lalamove` gera callback `message.outbound_manual`
- **Evidência:** timeline do pedido mostra a resposta do operador

### 69 — [Z] Auto-resposta fora do horário
- [ ] Fora do horário da fila: texto com telefone de plantão (Z4), no máximo 1 vez a cada 2 h por contato
- **Evidência:** teste fora do horário

### 70 — [Z] Mídia do motorista
- [ ] Foto/documento recebido → URL assinada no callback (comprovante, avaria, NF)
- **Evidência:** foto enviada pelo aparelho chega ao Lalamove

### 71 — [Z] IA desligada para motorista
- [ ] `chatbot-l1`, `copilot-live` e `automation-suggest-reply` não respondem automaticamente a contatos `lalamove` (só sugestão ao operador)
- **Evidência:** mensagem do motorista não gera resposta automática

### 72 — [Z] E2E com a conexão de teste
- [ ] Reconectar "[E2E] Conexão WhatsApp Teste" e cobrir envio → status → resposta → callback
- **Evidência:** spec E2E verde no CI do Zapp

## Bloco 6 — Lalamove: banco (73–84)

### 73 — [L] Ledger `notification_messages` 🔒
- [x] `id, alert_id, order_id, driver_id, stop_id, event, role (driver|pickup_contact|delivery_contact|internal), direction (outbound|inbound), channel (whatsapp|sms|email|slack), provider, recipient_phone, client_message_id unique, provider_message_id, template_key, template_version, body_preview, status, error_code, attempt, fallback_of uuid, cost_cents, segments, sent_at, delivered_at, read_at, failed_at, expires_at, created_at` — todas as colunas em `supabase/migrations/20261125120000_notification_ledger.sql` (tabela nas linhas 22-58; `client_message_id` único no índice `notification_messages_client_message_id_key`, linha 67)
- **Evidência:** escrita em `supabase/migrations/20261125120000_notification_ledger.sql` (PR #283, `MERGEABLE`), com todas as colunas acima mais `provider_sequence`/`occurred_at`/`metadata`. **Falta:** merge e `apply-migrations` — a tabela ainda não existe em produção (regra 8).

### 74 — [L] Máquina de estados
- [x] `queued → sent → delivered → read`; `failed`, `uncertain`, `expired`, `suppressed` terminais; transição inválida rejeitada por função — `notification_status_transition_allowed` (`20261125120000_notification_ledger.sql:98`) e a guarda dos callbacks `nextStatus` (`zapp-callback/payload.ts:247`, nunca regride; coberta por `payload.test.ts:130`)
- **Evidência:** `notification_status_transition_allowed(from,to)` na mesma migration é `IMMUTABLE` e testável sem tabela: `('sent','delivered')` → true, `('read','sent')` → false. Implementação em `nextStatus()` de `zapp-callback/payload.ts` (teste `nextStatus nao ressuscita mensagem falhada`). **Falta:** merge/aplicação da migration e o teste SQL em Postgres descartável.

### 75 — [L] `messaging_settings` (linha única) 🔒
- [x] `whatsapp_provider (zapp|evolution|off)`, `sms_provider`, `sms_fallback_after_min`, `monthly_budget_cents`, `quiet_hours_by_role jsonb`, `pilot_mode`, `shadow_mode`
- **Evidência:** linha seed criada; RLS admin
  **Estado real (27/12/2026):** `20261126120000_messaging_foundation.sql:23-44` cria a tabela com as 8
  colunas exatamente nesses nomes, `id boolean PRIMARY KEY CHECK (id)` para garantir linha única,
  `INSERT ... ON CONFLICT DO NOTHING` no default e RLS em `:193`. A tela `Configurações → Mensageria`
  (`src/pages/messagingSettings/`) lê e grava a mesma linha.

### 76 — [L] `message_templates` 🔒
- [x] `key, event, role, channel, version, body, variables text[], is_active, updated_by`
- [x] Variante SMS separada (≤ 160 caracteres)
- **Evidência:** migration aplicada
  **Estado real (27/12/2026):** `20261126120000_messaging_foundation.sql:49-72` — todas as colunas do
  plano mais `max_length` (é o que segura o SMS em 160), `UNIQUE (key, channel, version)` e índice parcial
  `message_templates_active_key_idx` garantindo **uma** versão ativa por chave+canal. A variante SMS é
  linha própria (`channel='sms'`), não texto no mesmo corpo.

### 77 — [L] Seed dos templates M1–M12
- [x] Textos aprovados pelo dono para WhatsApp e SMS
- **Evidência:** 28 linhas (14 chaves × 2 canais)
  **Estado real (27/12/2026):** o seed está em `20261126120000_messaging_foundation.sql:264+` e em
  `20261222120000` (corpo dos M10, que antes existiam como rota sem texto). São **14 chaves**
  (`M1_BRIEFING_ATRIBUICAO`, `M2_CONFIRMACAO_PRAZO`, `M3_LOCALIZACAO_CONTATO`, `M4_CHEGADA_COLETA`,
  `M5_POS_COLETA`, `M6_MULTIPARADAS`, `M7_PEDIDO_EDITADO`, `M8_CANCELAMENTO`, `M9_LEMBRETE_COMPROVANTE`,
  `M10_CHECAGEM`, `M10_PARADA`, `M10_DESVIO`, `M11_AGENDADO`, `M12_ENCERRAMENTO`) × 2 canais = 28 linhas;
  o plano falava em 12 eventos porque o M10 virou três perguntas. Todo texto é editável na tela
  `Configurações → Templates`, então ajuste de redação é operação, não migration.

### 78 — [L] Rotas evento × papel 🔒
- [x] `notification_routes`: `event, role, channels text[] (ordem), fallback_after_min, requires_reply, reply_timeout_min, is_enabled`
- [x] Usar as colunas já existentes `notify_sms`/`sms_numbers` de `alert_configurations` para destinatários fixos internos
- **Evidência:** rotas do catálogo seção 4 semeadas
  **Estado real (27/12/2026):** a tela `Rotas` de Configurações de Mensageria (`src/pages/messagingSettings/RoutesTab.tsx` + `RouteRow.tsx`) edita ordem dos canais, `fallback_after_min`, `requires_reply`/`reply_timeout_min` e liga/desliga a rota. Os destinatários fixos internos ficaram **inalcançáveis na UI**: `notify_sms`/`sms_numbers` existiam no banco desde 24/12/2025, mas o card de configuração de alertas listava só 5 canais (`AlertConfigCard.tsx:159`) — agora o chip SMS aparece com toggle próprio, os números são editados no mesmo diálogo (normalizados por `normalizePhone`, igual ao WhatsApp) e entram na lista de destinatários. Coberto por 3 casos novos em `AlertConfigCard.test.tsx`.

### 79 — [L] Estado de canal do motorista 🔒
- [x] Em `drivers`: `whatsapp_status (valid|invalid|unknown)`, `whatsapp_checked_at`, `preferred_channel`, `last_reply_at`
- **Estado real:** colunas e CHECKs em `20261126120000_messaging_foundation.sql` (`drivers_whatsapp_status_check`,
  `drivers_preferred_channel_check`); `notify-driver.ts` já lia `whatsapp_status`/`preferred_channel` para
  decidir o canal. O carimbo faltava: a resposta inbound agora grava
  `whatsapp_status='valid'`, `whatsapp_checked_at` e `last_reply_at` em `zapp-callback/ledger.ts`
  (`stampDriverReply`), sem derrubar o callback se o update falhar.
- **Falta:** marcar `invalid` quando o provedor recusa o número — nenhum código de erro do Zapp está
  mapeado ainda; hoje o estado só aprende pelo lado positivo.

### 80 — [L] Inbound no ledger
- [x] `direction='inbound'` com `body_preview`, `choice_id`, `media_url`, `location`
- **Evidência:** resposta real gravada
  **Estado real (27/12/2026):** `zapp-callback/ledger.ts:191-215` grava a resposta como `event=MESSAGE_INBOUND`, `direction=inbound`, com `body_preview` na coluna e `choice_id`/`media_url`/`location`/`in_reply_to` em `metadata` — não em colunas próprias. Ficam em `metadata` de propósito: o ledger é genérico (outbound também usa o mesmo shape) e abrir 3 colunas só para inbound duplicaria o mesmo dado. Coberto por `ledger.test.ts` e `inbound-exec.test.ts`.

### 81 — [L] Uso e custo 🔒
- [x] `messaging_usage (dia, canal, provedor, mensagens, segmentos, custo_cents)` + RPC de consumo, no modelo do `geo_budget`
- **Evidência:** soma diária bate com o ledger
  **Estado real (27/12/2026):** tabela e RPC nasceram em `20261126120000_messaging_foundation.sql:122-181` (`record_messaging_usage` soma idempotente por dia/canal/provedor; `messaging_month_cost_cents` devolve o acumulado do mês). Quem chama: `notify-driver.ts:605`, `manual.ts:246` e `job-worker/message-fallback.ts:194`. A tela `Uso e custo` (`usageSettings/UsageTab.tsx`) mostra o consumo e o teto.

### 82 — [L] RLS
- [x] `operator` lê ledger e templates; `admin` edita templates/rotas/settings; escrita de ledger só `service_role`
- **Evidência:** `get_advisors` sem alerta de RLS nas tabelas novas
  **Estado real (27/12/2026):** `20261125120000_notification_ledger.sql:123-140` — RLS ligado; leitura para `operator`/`manager`/`admin` via `has_role`; escrita só `service_role`. `notification_routes`/`message_templates`/`messaging_settings` seguem o mesmo par (leitura ampla, escrita `admin`). Não há tabela do motor de mensageria sem RLS.

### 83 — [L] Índices
- [x] `(order_id, created_at)`, `unique(client_message_id)`, `unique(provider, provider_message_id)`, `(status) where status in ('queued','sent')`
- **Evidência:** os 5 índices estão na migration `20261125120000` (`notification_messages_order_created_idx`, `..._client_message_id_key`, `..._provider_message_id_key`, `..._pending_idx`, `..._recipient_created_idx`). **Falta:** aplicar e rodar o `EXPLAIN` de verdade.

### 84 — [L] Retenção (Z8)
- [x] `pg_cron` diário zera `body_preview`/mídia > 90 dias e mantém metadados
- **Evidência:** `notification_messages_scrub_bodies(int)` + `cron.schedule('25 4 * * *')` na migration `20261125120000`, com guarda para banco sem `pg_cron`. **Falta:** aplicar (regra 8).

## Bloco 7 — Lalamove: motor de comunicação (85–98)

### 85 — [L] Módulo `_shared/messaging/`
- [x] Extrair de `send-notification` o despacho WhatsApp/SMS para `channels/`, `router.ts`, `ledger.ts` — e-mail, Slack, Bitrix24 e n8n ficam onde estão
- **Evidência:** `_shared/messaging/` tem `router.ts` (roteamento, silêncio, teto, dedup: 19 testes), `inbound.ts` (10 testes) e `_shared/channels/{zapp,sms}.ts` com suas interfaces; `send-notification` importa os helpers puros e mantém só o I/O. Testes do `send-notification` seguem verdes (40 passed). **Falta:** `ledger.ts` — sai junto com a migration `20261125120000` (PR #283), porque sem a tabela `notification_messages` não há onde escrever.

### 86 — [L] Canal Zapp completo
- [x] `zapp.ts` envia `client_message_id`, `correlation`, `expires_at`; lê `202 {message_id}`; mapeia os códigos da etapa 14
- **Evidência:** `_shared/channels/zapp.ts` (`SendOptions`, `correlationFields`, `parseZappAccepted`, `errorCodeFromResponse`, `ERROR_CODE_ACTIONS`); 11 testes novos em `_shared/channels/zapp.test.ts`; `send-notification/index.ts:248` passa o id estável

### 87 — [L] Secrets do Zapp 🔒
- [ ] `ZAPP_API_URL`, `ZAPP_API_KEY` (chave `zik_` da etapa 22), `ZAPP_CALLBACK_SECRET` nas edges
- **Evidência:** `list_secrets` mostra os 3 nomes

### 88 — [x] Roteador evento → papel
- [x] Lê `notification_routes`, monta a lista ordenada de canais e o template por canal
- **Evidência:** `_shared/messaging/registry.ts` (`loadRoutes`/`loadTemplates`, fallback para `DEFAULT_ROUTES` quando a tabela falta) e `dispatch.ts` (`planDriverMessage` decide pela rota do banco, pelo template por canal e pela preferência do motorista). `deno test supabase/functions/_shared/messaging/` → 86 testes, 0 falhas. Em produção o motor lê `messaging_settings` (zapp / sms `none` / `shadow_mode=true`) e as 14 rotas ativas.

### 89 — [L] Idempotência
- [x] `client_message_id = uuidv5(order_id|event|role|telefone|seq)`; reprocessar o mesmo evento não duplica mensagem
- **Evidência:** `send-notification/message-id.ts` (`buildClientMessageId` determinístico, telefone normalizado antes do hash); 9 testes em `message-id.test.ts`; índice único parcial `notification_messages_client_message_id_key` na migration `20261125120000`

### 90 — [x] Fallback temporizado
- [x] WhatsApp sem `delivered` em `sms_fallback_after_min` → `job_queue` tipo `message_fallback` envia SMS
- **Evidência:** `_shared/messaging/fallback.ts` (`shouldScheduleFallback`, `buildFallbackJob`, `smsFallbackText`), `notify-driver.ts` (`scheduleFallback` agenda com `dedup_key = message_fallback:<ledger>` e `next_retry_at = agora + sms_fallback_after_min`) e `job-worker/message-fallback.ts` (`processMessageFallback` confere entrega, `fallback_of` já existente, prazo via `shouldFallback` e só então gasta o SMS). 12 testes Deno verdes (5 puros + 7 com ledger fake): "WhatsApp entregue não gasta SMS", "fallback já enviado não repete", "falha do provedor lança para o job_queue tentar de novo". Tipo `message_fallback` na migration `20261209211000_message_fallback_job_type.sql` (aditiva).
- **Estado (09/12/2026):** `sms_fallback_after_min` **já era coluna** de `messaging_settings` (produção: 10) — a versão anterior deste texto dizia que a coluna não existia. Em produção `sms_provider = none`, então `shouldScheduleFallback` não agenda nada hoje: o motor liga sozinho quando o provedor de SMS for escolhido (etapas 2 e 3). Falta aplicar a migration — DDL, aguardando a sua liberação.

### 91 — [L] Fallback imediato
- [x] `invalid_number`, `instance_unavailable`, `recipient_blocked`, `channel.status=down` → SMS na hora
- **Evidência:** `_shared/messaging/router.ts` (`IMMEDIATE_FALLBACK_REASONS`, `needsImmediateFallback`); `zapp.ts` mapeia o código → `errorCode`; `send-notification/index.ts` (dentro do `dispatch`) troca por SMS quando o código está naquela lista e o canal SMS existe; os 4 códigos e o negativo (`timeout`) testados em `router.test.ts`

### 92 — [x] Opt-out unificado
- [x] Consulta `is_phone_opted_out` antes de qualquer canal; opt-out do motorista gera alerta interno (a operação precisa de outro meio)
- **Evidência:** número em opt-out → `suppressed` no ledger
- **Estado:** consulta aplicada aos **dois** caminhos de destinatário em `send-notification/index.ts` (ad-hoc e `alert_configurations`, canais WhatsApp/SMS). O alerta à operação entrou em `zapp-callback/inbound-exec.ts` (`openOptOutAlert`): tipo `DRIVER_OPT_OUT`, severidade `WARNING`, telefone **mascarado** (`maskPhone`), um alerta aberto por número (a segunda resposta "SAIR" não duplica; alerta arquivado não bloqueia um novo pedido). Como `alerts.type` é o enum `alert_type`, o valor novo vem da migration `20261222090000_alert_type_driver_opt_out.sql` (DDL — aguardando liberação do dono).
- **Testes:** `inbound-exec.test.ts` — "opt-out abre alerta mascarado para a operacao", "opt-out repetido do mesmo numero nao duplica o alerta", "alerta arquivado nao impede um novo pedido de saida" (12 passed).

### 93 — [x] Horário de silêncio por papel (Z9)
- [x] Motorista com pedido ativo isento; fornecedor/cliente seguem `geo_defaults`
- **Evidência:** `dispatch.ts` (`quietWindowFor` + exceção `hasActiveOrder`) com `notify-driver.ts` contando pedidos em `PENDING/MATCHED/ON_GOING/PICKED_UP`; testes "Z9: madrugada silencia o motorista parado" e "Z9: madrugada nao cala o motorista com pedido em andamento". Em produção `quiet_hours_by_role = {}` → nenhuma janela ativa até o operador configurar.

### 94 — [L] Deduplicação
- [x] `claim_alert_notification` com chave `event:order:role` para os eventos M*
- **Evidência:** `claim_alert_notification` já existia (`20260712221144_...sql:58`) e a chave era `evento:pedido:severidade`; passou a `evento:pedido` sem severidade para os eventos de rastreio (`DEDUP_SEVERITY_FREE_EVENTS` em `_shared/messaging/router.ts`, consumido em `send-notification/index.ts`) — ETA oscilando entre WARNING e CRITICAL a cada atualização de posição gerava uma mensagem por oscilação. `role` fica fora da chave porque cada despacho tem um único destinatário hoje; entra junto com os templates M1–M12 (etapas 101–112).

### 95 — [L] Limite por motorista
- [x] No máximo 6 mensagens automáticas a cada 10 min por motorista (exceto M8)
- **Evidência:** `_shared/messaging/router.ts` (`DRIVER_RATE_LIMIT`, `isRateLimited`, `RATE_LIMIT_EXEMPT_EVENTS`); ligado no despacho em `send-notification/index.ts` (`isDriverRateLimited`, conta `alerts_sent` por telefone normalizado — a tabela não tem `driver_id`); 5 testes em `router.test.ts`

### 96 — [L] Edge `zapp-callback`
- [x] Verifica HMAC e janela anti-replay; atualiza ledger (status/sequência); grava inbound; responde 2xx rápido
- [x] Rota de leitura para o cartão do Zapp (etapa 67), autenticada pela mesma chave
- **Evidência:** `supabase/functions/zapp-callback/` — `security.ts` (HMAC `${t}.${corpoCru}`, janela 5 min simétrica, fail-closed sem `ZAPP_CALLBACK_SECRET`), `payload.ts` (3 eventos, tabela código→ação da etapa 14, `nextStatus` que não regride), `ledger.ts` (status/inbound/outbound_manual com idempotência). 42 testes verdes; `deno check` limpo; `GET ?order_id=` autenticado pela mesma chave.

  **Achado de producao (09/12/2026):** o codigo estava certo, mas a funcao foi publicada com `verify_jwt = true` — ela nao tinha bloco em `supabase/config.toml`, entao o deploy aplicou o default e a plataforma respondia **401 antes do codigo**: nenhum callback do Zapp jamais chegou ao ledger. Corrigido nesta mesma leva com `[functions.zapp-callback] verify_jwt = false` no `config.toml`; passa a valer no proximo deploy de edges (`deploy-edges.yml` aplica o `verify_jwt` declarado no arquivo).

### 97 — [L] Compatibilidade com `alerts_sent`
- [x] Continuar gravando `alerts_sent` até a etapa 138 migrar a tela
- **Evidência:** `send-notification/index.ts` chama `recordNotificationLog` (insert em `alerts_sent`) em todos os caminhos de despacho — whatsapp (:448), sms da contingência da etapa 91 (:435), bitrix (:930) e ad-hoc (:976); `NotificationHistoryPage` continua lendo `alerts_sent` (`useNotificationHistory`). 125 tests verdes localmente.

### 98 — [x] Testes de contrato do motor
- [x] `deno test` para roteador, idempotência, fallback, opt-out, silêncio, limite
- **Evidência:** job `Deno Contract Tests` (`.github/workflows/ci.yml:110`) roda `_shared/messaging/` (29 testes: roteamento, silêncio por papel, teto por motorista, dedup, interpretador de inbound), `_shared/channels/` (Zapp e SMS) e `send-notification/` (40 testes: idempotência em `message-id.test.ts`, silêncio em `quiet-hours.test.ts`, opt-out e destinatários em `recipients.test.ts`, SMS em `sms-dispatch.test.ts`). CI `success` em `83e41fd`.

## Bloco 8 — Lalamove: eventos ao motorista (99–112)

### 99 — [x] Telefone do motorista confiável
- [x] Normaliza para E.164 antes de gravar e completa o telefone de quem já existia
- **Evidência:** `lalamove-webhook/index.ts` no `DRIVER_ASSIGNED` (`normalizePhone`, `UPDATE drivers.phone` só quando muda, descarte logado de número inutilizável) e `notify-driver.ts` recusando motorista sem telefone (`sem_telefone`).

### 100 — [L] Troca de motorista
- [x] `ORDER_REPLACED`/`lalamove_order_replacements`: M8 ao motorista antigo e M1 ao novo — implementado em `lalamove-webhook/index.ts`: o `select` da atualizacao de `lalamove_id` passou a trazer `driver_id` e, quando a substituicao e aplicada agora, dispara `notifyDriverEvent('ORDER_CANCELLED', previousDriverId, orderUuid, { order_number })` (M8, template `M8_CANCELAMENTO`); o M1 do motorista novo vem do `DRIVER_ASSIGNED` do pedido novo, que resolve para o mesmo UUID porque o `lalamove_id` ja foi migrado
- **Evidência:** simulação de troca gera as 2 mensagens
- **Estado:** o lado do dado está pronto — `lalamove-webhook/index.ts:1068-1147` grava a trilha idempotente em `lalamove_order_replacements`, atualiza `lalamove_id` só quando ainda está no antigo e registra `ORDER_REPLACED` em `lalamove_status_history`. Os dois disparos agora existem: M8 sai do proprio `ORDER_REPLACED` (reusa a rota/template de `ORDER_CANCELLED`, ja que o texto correto e "nao siga para a coleta") e o M1 vem do `DRIVER_ASSIGNED` do pedido novo.

### 101 — [~] M1 Briefing de atribuição
- [x] Variáveis: pedido interno, endereço/janela da coleta, responsável, instruções, link de rota (`share_link`) — `loadOrderVariables` (`_shared/messaging/notify-driver.ts:142`) preenche `order_number`, `pickup_address`, `pickup_window`, `pickup_contact`, `pickup_notes`, `share_link`, `driver_name`; template M1 semeado em `20261126120000_messaging_foundation.sql`
- **Evidência:** motor pronto e ligado no webhook (`DRIVER_ASSIGNED` → `notifyDriverEvent`); variáveis montadas de `lalamove_orders` por `loadOrderVariables` (`order_number`, `pickup_address`, `pickup_window` em BRT, `pickup_contact`, `pickup_notes`, `share_link`, `pickup_location_link`). **Falta:** `shadow_mode=true` em produção e secrets do Zapp (etapa 87) — hoje o aviso é decidido e gravado como `suppressed` (`modo_sombra`), sem envio.

### 102 — [x] M2 Confirmação com prazo
- [x] Pedido de confirmação ao motorista 2 min depois do M1, quando o pedido ainda não tem `driver_pickup_confirmed_at`
- [x] Sem resposta em `reply_timeout_min` → alerta interno `DRIVER_NO_CONFIRMATION` no painel (`alerts`), um por pedido
- [x] Linha em `alert_configurations` para o novo tipo (só então o operador recebe push/canal, não apenas o painel)
- **Evidência (emissor):** `sendConfirmationNudges` (`_shared/messaging/auto-notices.ts`) roda no cron de 2 min do `check-driver-alerts`; a base é a linha outbound de `DRIVER_ASSIGNED` no ledger (não o pedido com motorista) e a janela é `now-6h .. now-2min`. Ledger e `client_message_id` determinístico são a trava de duplicidade. Testes em `auto-notices.test.ts` (janelas, já-confirmado, já-cobrado, status bloqueados, pedido ausente).
- **Evidência (prazo):** `sendConfirmationEscalations` fecha o mesmo ciclo: cobrança outbound mais velha que o `reply_timeout_min` da rota (5 min em produção), **sem nenhuma linha inbound depois dela**, sem `driver_pickup_confirmed_at` e sem status bloqueado vira uma linha em `alerts` (`DRIVER_NO_CONFIRMATION`, `metadata.source = confirmation_timeout`). O alerta aberto é a trava do cron; o retorno da função expõe `noConfirmations`. 6 testes novos cobrem prazo da rota/padrão, resposta depois da cobrança, alerta aberto × arquivado, status bloqueados e janela.
- **Evidência (configuração):** migration `20261224140000_alert_driver_no_confirmation.sql` cria a linha do tipo em `alert_configurations` (canal `whatsapp`, `is_enabled = true`, intervalo mínimo 600 s, mensagem com `{{order_ref}}`/`{{driver_name}}`, `ON CONFLICT DO NOTHING`). Sem essa linha o tipo fica fora do liga/desliga da tela **e** fora do JOIN de `get_pending_escalations` (`c.alert_type = a.type AND c.is_enabled AND c.escalation_enabled`), que é o único caminho pelo qual um alerta de painel chega ao operador por canal (`escalate-alerts` → `send-notification` com `is_escalation`). O `DRIVER_NO_CONFIRMATION` da resposta "2 = problema" (`zapp-callback/inbound-exec.ts:57`) é o mesmo tipo — as duas origens convivem.
- **Limite de operação (não de código):** em produção as 16 linhas de `alert_configurations` estão com `recipients = []` e `escalation_enabled = false`, então **nenhum** tipo escala para canal hoje. A linha nova segue o mesmo padrão dos demais: o canal acende quando o dono cadastrar o número/liga o escalonamento na tela; até lá o alerta aparece no painel, como antes.

### 103 — [x] M3 Localização e contato
- [x] `send-location` da coleta + `send-contact` do responsável (texto com link de mapa, o Zapp só aceita texto)
- **Evidência:** `lalamove-webhook/index.ts` dispara dois avisos no `DRIVER_ASSIGNED` — M1 (`seq` 0, briefing) e M3 (`seq: 1`, `templateKey: "M3_LOCALIZACAO_CONTATO"`). `loadTemplates` aceita `key` explícito (`registry.ts`) e `notifyDriver` repassa no `NotifyDriverRequest.templateKey`; o `client_message_id` com `seq` distinto impede o ledger de tratar o M3 como repetição do M1. Variáveis de `loadOrderVariables`: `pickup_location_link` (link de mapa sem chave) e `pickup_contact`. Testes em `notify-driver.test.ts` (2): sem `key` vence M1; com `key`+`seq` sai o M3 com `template_key` no ledger. `deno test _shared/messaging/` 130 passed.
- **Limite conhecido:** o Zapp aqui só entrega texto (`TextChannel`) — bolha nativa de localização/contato depende da API do gateway (outro repositório); hoje o motorista recebe link e telefone clicáveis. Em produção `shadow_mode = true` e sem token do Zapp o par é decidido e gravado como `suppressed`.

### 104 — [x] M4 Chegada na coleta
- [x] Gatilho `DRIVER_ARRIVED_PICKUP` (geofence do plano Google) → ponte no `job-worker`: o job `notification` do evento geo passa também pelo motor do Bloco 7 (`geoAlertDriverEvent` + `avisarMotorista`)
- **Evidência:** `job-worker/notification-bridge.test.ts` (5 testes, `deno test` verde, `deno check` limpo) e simulação com payload real de produção (`job_queue` do evento geo do pedido `608ae635`/motorista `0e0f111c`): plano `shadow [whatsapp]`, template `M4_CHEGADA_COLETA v1`, rota ligada em produção; rota desligada no painel → `suppress evento_desligado`; `APPROACHING_PICKUP` (destinatário é o contato da coleta) não gera aviso ao motorista
- **Limite conhecido:** `simulate-driver-movement` é bloqueada em produção (403 por ambiente); a evidência veio do payload real do trigger. Falta a ação sobre a resposta "1 = coletado" (etapa 102)

### 105 — [~] M5 Pós-coleta
- [x] Gatilho `PICKED_UP`; inclui exigência de comprovante quando `requires_pod` — `notifyDriverEvent('ORDER_PICKED_UP')` (`lalamove-webhook/index.ts:496`, case em `:815`) e `pod_requirement` montado quando `requires_pod` (`notify-driver.ts:169`)
- **Evidência:** `lalamove-webhook` `ORDER_PICKED_UP` → `notifyDriverEvent`; `loadOrderVariables` fornece `delivery_address`, `delivery_contact`, `delivery_window` e `pod_requirement` só quando `requires_pod`. **Falta:** envio real (ver M1).

### 106 — [L] M6 Multi-paradas
- [x] Ao concluir parada (`lalamove_stops.completed_at`), envia a próxima
- **Evidência:** pedido com 3 paradas gera 2 mensagens M6 — provado em
  `_shared/messaging/m6.test.ts` (`M6: pedido de 3 paradas gera exatamente 2 avisos, um por parada
  concluida`): o teste reproduz a guarda que `efeitoPickedUp` roda no webhook (marca `completed_at` da parada e
  chama `shouldSendNextStop`), com `lalamove_stops` de mentira respondendo as duas contagens. Resultado: `seq`
  `[1, 2]` e o último parada não avisa; `seq` diferente impede o ledger tratar o segundo aviso como repetição do
  primeiro. Pedido de 2 paradas não gera M6 (`MULTI_STOP_MIN = 3`, `auto-notices.ts:18`) porque coleta + entrega
  é o fluxo normal, já coberto pelo M5. Implementação: `DRIVER_STOP_COMPLETED` com `next_stop_address`/
  `next_stop_contact` (`lalamove-webhook/index.ts:498-504`), template `M6_MULTIPARADAS` e rota
  `DRIVER_STOP_COMPLETED → driver → whatsapp` (`20261126120000_messaging_foundation.sql:274-275, 299`).

### 107 — [x] M7 Pedido editado
- [x] `ORDER_EDITED`: diferença antes → depois (endereço, contato, horário)
- **Estado real:** `lalamove-webhook` `ORDER_EDITED` → `diffOrderEdit` (`lalamove-webhook/editSummary.ts`)
  compara o payload com o que está gravado: lê `lalamove_stops` (`stop_index`, `address`, `contact_name`,
  `contact_phone`) e o `total_cost` **antes** de gravar o valor novo, e devolve resumo + patches. O resumo agora
  é o diff de verdade — "endereco da parada 1 mudou", "contato da parada 2 mudou", "parada 3 entrou", "parada 2
  saiu", "valor agora R$ 45,50" — no máximo dois itens mais "e mais N", porque o mesmo texto vai num SMS de 160
  caracteres. Endereço e contato alterados na mesma parada viram um item só. Os patches atualizam
  `lalamove_stops` (só as colunas alteradas; nunca latitude/longitude, e sem criar linha), então a edição
  seguinte compara com o dado certo. Sem mudança real o resumo é `null` e o aviso não sai. **Horário:** o
  payload do `ORDER_EDITED` da Lalamove não traz janela de horário — quando vier, entra na mesma comparação.
  `change_summary` alimenta o M7 (`Pedido {{order_number}} atualizado`), então o motorista confirma que viu.
  7 testes em `editSummary.test.ts` (`ok | 7 passed | 0 failed`) e `deno check` limpo em `index.ts`.

### 108 — [x] M8 Cancelamento
- [x] SMS + WhatsApp em paralelo, ignora teto de custo
- **Evidência:** `lalamove-webhook` `ORDER_CANCELLED` → `notifyDriverEvent`; rota de produção `ORDER_CANCELLED = sms,whatsapp` (Z3).
- **Estado real:** `MULTI_CHANNEL_EVENTS` (`_shared/messaging/router.ts`) faz o `dispatchDriverMessage`
  percorrer **todos** os canais do plano e parar só quando acaba a lista — um envio que dá certo não
  cancela o outro; `BUDGET_EXEMPT_EVENTS` tira o cancelamento do corte do teto mensal (Z5), que continua
  valendo para os demais eventos. O ledger grava `metadata.attempts` com os dois canais (senão o painel
  contaria um aviso só) e o `notify-driver` não agenda o fallback de SMS quando o SMS já saiu no mesmo
  despacho (evitava SMS duplicado 10 min depois). 4 testes novos em `dispatch.test.ts` (dois canais,
  isenção do teto, segundo canal fora do ar, evento comum seguindo no primeiro canal) e 2 em
  `notify-driver.test.ts` (multi-canal sem fallback repetido; WhatsApp sozinho ainda agenda o fallback).
  **Limite conhecido:** `sms_provider = none` em produção continua filtrando o SMS (configuração, não
  código) — com provedor ligado o M8 sai pelos dois.

### 109 — [x] M9 Lembrete de comprovante
- [x] Gatilho `MISSING_POD`; foto recebida (etapa 116) encerra o lembrete
- **Estado real:** o gatilho já existia — `check-driver-alerts` (bloco 3) cobra POD de pedido
  `requires_pod && !pod_received` entregue há mais de `POD_DEADLINE`, abre o alerta CRITICAL
  `MISSING_POD` (respeitando `POD_ALERT_ENABLED`) e chama `avisarMotorista('MISSING_POD')`, que é a
  rota `MISSING_POD` do painel de mensageria (etapa 102 + router). O que faltava era o **encerramento**:
  a foto do comprovante caía em `skip` (`comprovante_sem_tipificacao`) e o cron voltava a cobrar. Agora o
  efeito `stop_proof` em `zapp-callback/inbound-exec.ts` dispensa os `MISSING_POD` abertos do pedido
  antes de devolver o skip, e o próximo ciclo do cron não reabre porque já não há alerta ativo.
- **Evidência:** `zapp-callback/inbound-exec.test.ts` — "etapa 109: foto do comprovante encerra o lembrete
  de POD"; `check-driver-alerts/index.ts:319-350` (gatilho com janela de lookback); `deno test
  supabase/functions/zapp-callback/` = 55 passed

### 110 — [L] M10 Checagem de atraso/parada/desvio
- [x] Gatilhos `ETA_DELAY`, `DRIVER_STOPPED`, `ROUTE_DEVIATION`; resposta vira motivo no pedido
- **Estado real:** `ETA_DELAY` já disparava em `job-worker/index.ts` (`avisarMotorista`); parada
  longa e desvio só criavam alerta e passam a avisar pelo mesmo `notifyDriver` em
  `check-driver-alerts/index.ts`. As três perguntas do M10 viraram um mapa único em
  `_shared/messaging/inbound-event.ts` (`isM10Event`, `M10_CHOICES`) para `DRIVER_STOPPED` e
  `ROUTE_DEVIATION`, que antes caíam em palavra-chave. A resposta grava
  `metadata.driver_problem_note` — opção 1 "trânsito" pelo efeito `order_note`, opções 2 e 3
  junto do incidente; carimbo de primeira vez preserva a explicação original. Os templates
  `M10_PARADA`/`M10_DESVIO` nascem na `20261222120000` (as rotas já existiam sem corpo).
- **Evidência:** `deno test supabase/functions/zapp-callback/ supabase/functions/_shared/messaging/`
  = 187 verdes, incluindo "M10 responde 1 e o motivo do trânsito vai para o pedido" e
  "desvio responde 1 e grava o motivo do trânsito".

### 111 — [L] M11 Pedido agendado
- [x] Lembrete para `scheduled_at − 30 min`, cancelado se o pedido mudar
- **Evidência:** `auto-notices.test.ts` — 4 casos (avisa uma vez, segunda passada não repete, pedido
  cancelado/concluído/coletado/sem motorista não avisa, janela `now .. now+30min`)
- **Decisão de implementação (27/12/2026):** o plano pedia um job em `job_queue` por pedido; o que existe
  é uma varredura no cron de 2 min (`sendScheduledReminders`, `_shared/messaging/auto-notices.ts:71`,
  chamada em `check-driver-alerts/index.ts:382`) que busca pedidos com `scheduled_at` dentro de
  `now .. now+30min`. Escolha consciente: (1) não cria uma linha de fila por pedido agendado, o que
  poluiria `job_queue` e exigiria cancelamento em cada edição/cancelamento; (2) o cron de 2 min já roda
  para o M2/M6, então a janela de 30 min garante o aviso **antes** do horário mesmo com uma rodada perdida;
  (3) a trava de duplicidade é o ledger (`client_message_id` determinístico) + `ORDER_SCHEDULED_REMINDER`
  já enviado, não o job. Trocar por `job_queue` agora só adicionaria estado para cancelar — sem ganho de
  pontualidade real.

### 112 — [x] M12 Encerramento
- [x] `COMPLETED`: agradecimento; fecha a correlação para respostas posteriores irem só à fila humana
- **Estado real:** o agradecimento já sai por `ORDER_COMPLETED` (`lalamove-webhook` → `notifyDriverEvent`) com
  `order_number` e `driver_name` do pedido/cadastro. A correlação fecha no inbound: `applyInboundEffects`
  (`zapp-callback/ledger.ts`) lê `lalamove_orders.status` junto com a posição e passa `orderStatus` no
  `InboundContext`; `planInboundAction` (`_shared/messaging/inbound-actions.ts`) trata como encerrado
  `COMPLETED`, `CANCELLED`, `CANCELED` e `FAILED` — nada é carimbado, nenhum incidente nasce e nenhum
  `tracking_event` é criado: o plano vira um badge `pedido_encerrado` e o motivo vai para `skipped`. A linha
  inbound continua sendo gravada amarrada ao pedido, então a resposta aparece no inbox do operador e nada se
  perde. Leitura best-effort: sem status (ou pedido sem id) o caminho antigo segue valendo. Opt-out fica de
  fora da regra — é do telefone, não da corrida. 4 testes puros em `inbound-actions.test.ts` e 1 de integração
  em `ledger.test.ts` (`ok | 138 passed | 0 failed` e `ok | 14 passed | 0 failed`).

## Bloco 9 — Lalamove: respostas do motorista (113–118)

### 113 — [L] Interpretador de respostas
- [x] Ordem: id de opção → número "1/2/3" → palavras-chave ("cheguei", "a caminho", "problema", "coletado") → texto livre
- **Evidência:** `_shared/messaging/inbound.ts` (`classifyInbound`, `normalizeInboundText`); 10 testes em `inbound.test.ts` com a tabela de frases reais — id de opção vence dígito, dígito vence palavra, "não consigo chegar" é `problem` e não `arrived`/`decline`, acento e caixa alta não mudam nada, e "assim" não vira "sim". Ligado no consumo do inbound (`zapp-callback/ledger.ts` → `classifyReply`). O dígito só é interpretado com o mapa do evento que originou a mensagem (`inbound-event.ts`, `EVENT_CHOICES`), porque "1" não significa nada fora do template que perguntou.

### 114 — [L] Ações por resposta
- [x] Confirmação → `tracking_events` + `metadata.driver_confirmed_at`; problema → `driver_incidents` + alerta interno
- **Estado real:** decisão pura em `_shared/messaging/inbound-actions.ts` (`planInboundAction`) e
  execução em `zapp-callback/inbound-exec.ts` (`executeInboundPlan`), chamada por
  `applyCallback` logo depois de gravar a linha inbound. Respeita os NOT NULL do schema:
  `tracking_events` só sai com motorista **e** posição, `driver_incidents` só com
  `driver_id` — sem eles o efeito é convertido em badge e o motivo vai para `skipped`.
  Carimbos no pedido são "primeira vez" (não reescrevem) e nunca tocam `status`, que é
  o que dispara sincronia Bitrix24. Recusa abre alerta `DRIVER_NO_CONFIRMATION`;
  problema não duplica alerta porque já nasce em `driver_incidents`. Foto de
  comprovante fica no inbox: `lalamove_stop_proofs` separa POP de POD e
  `lalamove_stops` não diz o tipo da parada.
- **Evidência:** 12 testes em `inbound-actions.test.ts` + 9 em `inbound-exec.test.ts` +
  2 de integração em `zapp-callback/ledger.test.ts` (resposta "1" ao M4 carimba
  `metadata.driver_pickup_confirmed_at` e a linha inbound nasce com `order_id`/`driver_id`).

### 115 — [x] Texto livre
- [x] Vai para a timeline e sinaliza "aguardando operador" (a conversa já está na fila do Zapp)
- **Estado real:** o motorista escreve algo que o piloto não entende (`planInboundAction` →
  `{ kind: "operator_badge", reason: "texto_livre" }`) e o efeito caía em `badge_no_inbox` — a
  mensagem aparecia na conversa do pedido e **ninguém era avisado**. Agora `BADGE_ALERT_TYPES`
  (`zapp-callback/inbound-exec.ts`) mapeia `texto_livre` para o alerta `OPERATOR_ATTENTION`
  (severidade INFO, título "Mensagem do motorista aguardando operador", `order_id`/`driver_id`/
  `metadata.message_id` preenchidos). O texto continua indo para a timeline, sem incidente e sem
  reclassificar o motorista. Na aba Comunicação (`orderDetail/CommunicationSection.tsx`) a linha
  recebida mostra o selo **"Aguardando operador"** lendo `metadata.reason` do ledger
  (`useOrderMessages` passou a projetar `reason`); além do selo por mensagem, o cabeçalho da aba
  mostra o mesmo aviso enquanto a última palavra da conversa for do motorista — decisão pura em
  `orderDetail/aguardandoOperador.ts`, comparando por data (não pela ordem da lista) — e ele sai
  sozinho quando a operação responde (mensagem `MANUAL` da etapa 132 ou qualquer envio do motor).
  Tipo adicionado ao enum `alert_type` na migration
  `20261224130000_alert_operator_attention.sql`, com rótulo/ícone/descrição em
  `alertConfigCard/constantes.ts`, `useAlertGrouping.ts` e `AlertsDetailDialog.tsx`.
- **Evidência:** `zapp-callback/inbound-exec.test.ts` — "etapa 115: texto livre do motorista abre alerta
  aguardando operador"; `zapp-callback/ledger.test.ts` — "etapa 115: texto livre abre alerta de operador,
  nunca incidente"; `aguardandoOperador.test.ts` — 4 testes do selo de cabeçalho;
  `deno test supabase/functions/zapp-callback/` = 55 passed; `tsc --noEmit` limpo

### 116 — [L] Mídia recebida
- [x] Foto como comprovante → `lalamove_stop_proofs` (pendente de validação); avaria → anexo do incidente
- **Evidência:** `classifyInboundMedia` em `_shared/messaging/inbound.ts` + `inbound-actions.ts` (etapa 116): foto sem texto vira `stop_proof` quando há parada; sem parada vira badge `media_avaria`/`media_comprovante`; texto com foto mantém o intent. 49 passed em `_shared/messaging/` (PR #281).

### 117 — [x] Opt-out do motorista
- [x] Callback `contact.optout` → `notification_optouts` + alerta interno
- **Estado real:** o reconhecimento do pedido de saída está feito e testado
  (`isOptOutKeyword`/`classifyInbound` → `intent: "optout"`, PR #281); a tabela e a RLS
  existem desde `20261123200000_optout_and_tracking_end.sql` e o leitor
  `is_phone_opted_out()` já é chamado no `send-notification`. O que faltava — a operação
  saber na hora — está em `zapp-callback/inbound-exec.ts`: ao gravar em
  `notification_optouts`, `openOptOutAlert` abre um alerta `DRIVER_OPT_OUT` (WARNING) com
  `order_id`/`driver_id`, telefone **mascarado** por `maskPhone`, `metadata.source =
  "inbound_optout"`, `reason = "optout"` e o texto truncado em 200 caracteres. Um alerta
  aberto por número é a trava: a segunda resposta "SAIR" do mesmo telefone não abre outro
  (consulta os últimos 50 alertas do tipo e compara `metadata.phone` + `is_dismissed`).
  O alerta é best-effort: falhar nele nunca derruba o inbound — o opt-out já valeu e a
  resposta só registra o sufixo `:alerta_falhou`. Tipo no enum `alert_type` pela migration
  `20261222090000_alert_type_driver_opt_out.sql` (só `ADD VALUE`), com rótulo, ícone
  (`UserMinus`) e descrição em `alertConfigCard/constantes.ts`, `useAlertGrouping.ts`,
  `AlertsDetailDialog.tsx` e no union de `integrations/supabase/types.ts` — sem isso o
  painel mostraria o enum cru ao operador.
- **Evidência:** `zapp-callback/inbound-exec.test.ts` e `ledger.test.ts` cobrem opt-out com e
  sem alerta; `deno test supabase/functions/zapp-callback/` = 57 passed; `npx tsc --noEmit` limpo.

### 118 — [L] Registro no Bitrix24
- [x] Mensagens enviadas/recebidas viram atividade no item SPA 1690 (`bitrix24_activities`, fila existente)
- **Evidência:** `_shared/messaging/bitrix-activity.ts` decide tipo/assunto/descrição a partir da linha do ledger (`bitrix-activity.test.ts`, 8 casos). O enfileiramento fica no banco (`20261221104000_trigger_atividade_mensagem.sql`): trigger `AFTER INSERT OR UPDATE OF status` em `notification_messages` chama `add_job('bitrix_activity', …)` com dedup por `notification_message_id` — cobre os quatro caminhos que escrevem o ledger (send-notification, zapp-callback, sms-callback, fallback) e nunca derruba o ledger (`EXCEPTION WHEN OTHERS` → `RAISE WARNING`). `job-worker` (`processBitrixActivity`) chama `bitrix24-spa-sync` com `action: 'activity'`, que publica `crm.timeline.comment.add` em `DYNAMIC_1690` e grava a linha em `bitrix24_activities` (`spa_id` novo, `deal_id` passou a nullable com CHECK `card_requerido`). Cenários do trigger conferidos em Postgres 17 com as 261 migrations aplicadas: `queued`/`suppressed`/sem `order_id` não enfileiram; `sent` enfileira 1; `delivered`→`read` não duplica; `failed`/`uncertain`/inbound enfileiram; mensagem já registrada no card não reenfileira. **Falta:** o item do pedido só mostra a atividade depois do Apply Migrations das três migrations e do deploy da edge — observação em produção pendente do lote de DDL aprovado.

## Bloco 10 — SMS (119–130)

### 119 — [L] Interface `SmsChannel`
- [x] `send(to, text, ref)`, `parseDeliveryReport(req)`, `parseInbound(req)`; resultado no mesmo formato do canal Zapp
- **Evidência:** `supabase/functions/_shared/channels/sms.ts` exporta `SmsChannel`; `sms.test.ts` cobre DLR e inbound dos dois provedores (PR #281)

### 120 — [L] Provedor principal (Z2)
- [x] Comtele (`auth-key`) e Zenvia (`X-API-TOKEN`) implementados com `AbortSignal.timeout(10_000)` e erro prefixado pelo provedor — `_shared/channels/sms.ts` (comtele `:126`, zenvia `:187`, `DEFAULT_TIMEOUT_MS = 10_000` `:46`, erros `Comtele API error:` `:148` / `Zenvia API error:` `:209`)
- **Evidência:** `createComteleChannel`/`createZenviaChannel` em `_shared/channels/sms.ts`; payload conferido em teste. **Falta:** provedor escolhido (Z2) e SMS real no número interno — sem `SMS_PROVIDER_API_KEY` nenhum envio aconteceu

### 121 — [L] Seletor de provedor
- [x] Seletor por env `SMS_PROVIDER` (`comtele` | `zenvia`), devolvendo `null` sem secret — `smsChannelFromEnv` (`_shared/channels/sms.ts:243-251`), coberto em `sms.test.ts:127-136`
- **Evidência:** `smsChannelFromEnv()` em `_shared/channels/sms.ts`, coberto por teste. **Falta:** ler de `messaging_settings.sms_provider` (tabela do Bloco 6, DDL pendente) para trocar sem deploy **Resolvido em 12/12/2026:** `smsChannelFromEnv(env, fetch, providerOverride)` — `notify-driver`, `manual` e `message-fallback` passam o `smsProvider` lido de `messaging_settings`, entao a escolha do admin na aba Provedores passa a valer; `none`/valor nao implementado continuam caindo no `SMS_PROVIDER` do ambiente (comportamento anterior preservado). Teste: `sms.test.ts` > "etapa 121: escolha do admin em messaging_settings vence o ambiente"; suites de mensageria 182 verde.

### 122 — [L] Secrets SMS 🔒
- [ ] `SMS_PROVIDER_API_KEY`, `SMS_WEBHOOK_SECRET`, remetente — só nas edges
- **Evidência:** `list_secrets` mostra os nomes

### 123 — [L] Remetente
- [ ] Remetente do provedor (código curto, número longo ou alfanumérico) e cadastro de modelo se o provedor exigir
- **Evidência:** SMS chega identificado

### 124 — [L] Texto SMS econômico
- [x] Transliteração de acentos (evita a codificação de 70 caracteres), contador de segmentos, corte seguro em 160
- **Evidência:** `toGsm7`/`smsSegments`/`composeSmsText` em `_shared/channels/sms.ts`; `sms.test.ts` prova 160 no 1º segmento e 153 nos seguintes, e que acento não cai para UCS-2 (PR #281)

### 125 — [L] Link curto no SMS
- [x] Usar `share_link` da Lalamove ou rota curta própria para detalhes
- **Evidência:** `shareLink` em `send-notification/sms-dispatch.ts` (`buildSmsBody`) entra sempre no fim do SMS — mesmo quando o template do operador não inclui `{{share_link}}` — porque o SMS não leva o mapa estático do WhatsApp. `send-notification/index.ts` lê de `metadata.share_link`; 2 testes em `sms-dispatch.test.ts`. **Falta:** rota curta própria (`lalamo.ve/…`) — hoje o link da Lalamove tem ~90 caracteres e come um segmento do SMS.

### 126 — [L] Edge `sms-callback`
- [x] Recibo de entrega (DLR) com verificação da assinatura do provedor → ledger
- **Evidência:** status `delivered` gravado após SMS real
  **Estado real (09/12/2026):** `supabase/functions/sms-callback/` recebe o DLR, escolhe o provedor por `smsChannelFromEnv()` (Comtele/Zenvia, os mesmos das etapas 120/121) e converte o recibo em escrita de ledger (`convert.ts`) para reaproveitar `applyCallback` do `zapp-callback` — a regra de status que nunca regride é a mesma, não uma segunda implementação. Autenticação fail-closed: sem `SMS_WEBHOOK_SECRET` devolve 503 e sem segredo válido (`x-webhook-secret` ou `Bearer`) devolve 401; com o segredo, payload não reconhecido e status desconhecido devolvem 200 `ignored` para o provedor não reentrar em retentativa infinita. O casamento com a mensagem enviada usa `provider_message_id`, que o motor de mensageria **já grava** (`notify-driver.ts` → `dispatch.ts` → `SmsSendResult.providerId`). 6 testes `deno test` verdes; `deno check` limpo; `actionlint` limpo no `ci.yml` que passou a rodar esses testes.
  **Falta para 100%:** o recibo só será gravado contra um SMS real quando existirem `SMS_PROVIDER`, `SMS_PROVIDER_API_KEY`, `SMS_SENDER` e `SMS_WEBHOOK_SECRET` (etapa 122) e o webhook do provedor for cadastrado apontando para esta edge. Nada foi enviado de verdade — a verificação foi por teste com payload real dos dois provedores.

### 127 — [L] Resposta por SMS
- [x] Inbound do provedor → mesmo interpretador da etapa 113
- **Evidência:** resposta "1" por SMS confirma
  **Estado real (09/12/2026):** `sms-callback` passou a ser o destino das duas coisas — recibo de entrega (etapa 126) **e** resposta do motorista. O payload é desempatado pelo próprio canal: `parseDeliveryReport` devolve `null` para resposta e `parseInbound` devolve `null` para recibo (Comtele `{type:"sms.response",data:{cellphone,message,id}}`, Zenvia `{id,from,contents:[{text}]}`). A resposta vira `kind: "inbound"` (`inbound.ts`) e entra no **`applyCallback` do `zapp-callback`**: a busca da mensagem respondida (última enviada ao telefone), o `classifyReply` da etapa 113 e o `executeInboundPlan` da etapa 114 são os mesmos — não existe segunda regra para SMS. Para o ledger não mentir, `LedgerWrite` ganhou `channel`/`provider` opcionais e `insertInbound` os respeita (default segue WhatsApp/Zapp), então a aba Comunicação mostra canal **SMS**. 7 testes Deno em `inbound.test.ts` (canal/provedor, texto cru com acento, SAIR, payload estranho, resposta vazia, sem remetente, prévia cortada em 280); suítes afetadas verdes: `sms-callback` 13, `zapp-callback` 53, `_shared/messaging` 123, `_shared/channels` 39.
  **Falta para 100%:** nenhuma resposta real — sem `SMS_WEBHOOK_SECRET` e número configurado no provedor, o provedor não tem para onde apontar o webhook.

### 128 — [x] Opt-out por SMS
- [x] "SAIR" → `notification_optouts`; texto de saída no 1º SMS ao número (`withOptOutFooter` + `isFirstSmsToPhone` em `_shared/messaging/dispatch.ts`/`notify-driver.ts`; rodapé `Responda SAIR para nao receber mais.` sem repetir nas mensagens seguintes)
- **Estado real (09/12/2026):** o reconhecimento (`isOptOutKeyword`, `classifyInbound` → `intent: "optout"`, com CANCELAR de fora de propósito) **e a gravação** já existem: `planInboundAction` devolve o efeito e `zapp-callback/inbound-exec.ts` grava em `notification_optouts` (ignora duplicata, pula sem telefone) — inclusive para a resposta que agora chega por SMS (etapa 127), porque o efeito é o mesmo. O leitor `is_phone_opted_out()` já barra o envio em `send-notification:413` e a aba Opt-outs da etapa 136 faz o CRUD.
  **Falta:** o rodapé de saída no **primeiro** SMS ao número ("responda SAIR para nao receber mais"). Não há sufixo de opt-out em `buildSmsBody`/`composeSmsText`, e "primeiro SMS" exige consultar se já houve envio para aquele telefone — por isso ficou fora desta leva.
- **Evidência:** `_shared/messaging/inbound.test.ts` — 4 testes de opt-out; `zapp-callback/inbound-exec.ts:94` grava o opt-out


### 129 — [L] Custo e teto (Z5)
- [x] Custo por segmento → `messaging_usage`; 80 % alerta, 100 % bloqueia (exceto M8)
- **Estado real:** custo por segmento entra em `messaging_usage` (`notify-driver.ts:559`,
  `job-worker/message-fallback.ts:194`). O bloqueio em 100 % já existia em `dispatch.ts` (`orcamento_estourado`:
  corta o SMS, o canal gratuito continua) e isenta os eventos de `RATE_LIMIT_EXEMPT_EVENTS` (M8). **O aviso de
  80 % não existia:** entra em `_shared/messaging/ops-alerts.ts` (`budgetLevel`) e roda na varredura de
  `check-driver-alerts`, criando `MESSAGING_BUDGET_WARNING` (80 %) ou `MESSAGING_BUDGET_EXCEEDED` (100 %)
  sem duplicar alerta aberto.
- **Evidência:** 4 testes de `ops-alerts.test.ts` (80 %, estouro, sem repetição, leitura de custo falhando)

### 130 — [L] Teste ponta a ponta do SMS
- [ ] Envio, DLR, resposta e opt-out no número interno
- **Evidência:** 4 linhas no ledger com status corretos

## Bloco 11 — Lalamove: telas (131–139)

### 131 — [L] Aba "Comunicação" no pedido
- [x] Timeline enviada/recebida, canal, status, custo, operador; realtime
- **Evidência:** rota existente (`OrdersPage`) com a aba; teste de componente
  **Estado real (09/12/2026):** a seção abre dentro do modal de detalhe do pedido (`src/components/orders/OrderDetailModal.tsx` renderiza `CommunicationSection`), lendo o ledger `notification_messages` por `order_id` através de `useOrderMessages` (`src/hooks/useOrderMessages.ts`, chave `qk.notifications.order`). Cada linha traz sentido (enviada/recebida), canal, status com cor, evento, prévia do corpo, telefone do motorista **mascarado** (`mascararTelefone`, DDI+DDD e 4 últimos dígitos), template, custo e código de erro. O cabeçalho soma mensagens, custo (R$) e falhas. Estados de carregando, erro e vazio estão implementados. Coberto por `CommunicationSection.test.tsx` (3 casos) e `mascararTelefone.test.ts` (3 casos) — 8 testes verdes junto do teste existente do modal, `tsc` e `eslint` limpos.
  **Realtime:** `notification_messages` passou a integrar a publicação `supabase_realtime` (`REPLICA IDENTITY FULL` + `ADD TABLE`, migration `20261227100000_realtime_notification_messages`). `useOrderMessages` assina o canal filtrando `order_id=eq.<pedido>` e invalida `qk.notifications.order` na chegada; o polling de 30s fica só como rede de segurança. Coberto por `useOrderMessages.test.tsx` (canal, filtro, invalidação, dois pedidos → dois canais, sem pedido → nenhum canal).
  **Operador:** o ledger não tem coluna de autor, mas as mensagens manuais já gravam `metadata.operator_id` (`manual.ts`). A RPC `listar_operadores_mensagem(uuid[])` (migration `20261227100100_listar_operadores_mensagem`, `SECURITY DEFINER` com `search_path` fixo, exige `operator`/`manager`/`admin` e devolve só os ids pedidos) traduz esse id em nome — sem abrir `auth.users` para o operador. A timeline mostra `por <nome>` e o hook resolve os nomes em uma consulta por conversa.

### 132 — [L] Mensagem manual ao motorista
- [x] Template ou texto livre, confirmação antes de enviar, `operator`+ (Z10)
- **Evidência:** envio manual aparece no aparelho e no ledger
  **Estado real:** campo "Escrever para o motorista" dentro da aba Comunicação do pedido (`ManualMessageComposer`, renderizado por `CommunicationSection` quando o pedido tem motorista). Texto livre até 1000 caracteres, contador, e **confirmação em dois passos** antes de qualquer envio. A chamada vai para a edge própria `send-manual-message` — `send-notification` exige `service_role` e o front nunca poderia chamá-la. RBAC é `operator|manager|admin` via `requireRole` (Z10), e o `sub` do JWT vai para o ledger como `metadata.operator_id`. Reaproveita do motor o que precisa ser idêntico (telefone do motorista, opt-out `is_phone_opted_out`, modo sombra, ledger `notification_messages` com `event="MANUAL"`, `record_messaging_usage`); fica de fora o que é do motor: rota por evento, janela de silêncio, limite de frequência e template. Bloqueios devolvem motivo traduzido na tela (`opt_out`, `modo_sombra`, `sem_provedor`, `pedido_sem_motorista`, `motorista_sem_telefone`, `provedor_nao_configurado`). Contrato `send-manual-message` v1/v2 registrado (30→31 no teste de cobertura, fixtures de válido/tipo-errado/valor-vazio). Coberto por `manual.test.ts` (5 casos Deno: sombra, opt-out, preferência por SMS com `sent`+consumo, falha do provedor, motorista desconhecido) e `ManualMessageComposer.test.tsx` (3 casos: sem texto não envia, confirmação antes do envio + bloqueio por opt-out, campo limpo após sucesso) — 133 testes Deno e 417 do front verdes, `tsc` e `eslint` limpos. **Sem DDL:** coube no schema existente.
  **Observação de produção:** hoje `shadow_mode=true` e `sms_provider=none`, então o envio real está bloqueado por configuração — a mensagem é registrada como `suppressed` com o motivo, e é isso que a tela informa ao operador.

### 133 — [L] Admin > Mensageria
- [x] Estado do Zapp (`/health`), provedor SMS, botão "enviar teste"; `requireMFA`; rota em `src/App.tsx` + `sidebar-config.ts` — o Zapp nao expoe `/health` no repo, entao o estado do canal vem do ledger: `useChannelHealth`/`summarizeChannelHealth` (`src/hooks/useMessaging.ts`) resumem entregas/falhas/suppressed das ultimas 24h e o card "Estado dos canais" em `src/pages/messagingSettings/ProvidersTab.tsx` mostra `entregando`/`com falhas`/`sem entrega`/`sem dados` com o ultimo `error_code`; testado em `src/hooks/useMessaging.test.ts`
- **Evidência:** tela acessível só a admin com MFA
  **Estado real:** a tela existe e cobre a maior parte da etapa — `src/pages/MessagingSettingsPage.tsx`, rota `/settings/messaging` com `requireMFA` em `src/App.tsx`, item em `src/components/layout/sidebar-config.ts` (admin). Aba **Provedores**: provedor de WhatsApp, provedor de SMS, fallback em minutos, teto mensal em R$, `shadow_mode` e `pilot_mode`, com a lista de bloqueios que impedem envio real. **Botao "enviar teste" entregue:** a aba Provedores envia uma mensagem real e a edge `test-notification` usa o mesmo remetente do motor (Zapp quando configurado, senao Evolution) — `supabase/functions/_shared/channels/whatsapp-test.ts` + `useSendTestWhatsApp` em `src/hooks/useMessaging.ts`. **Estado do canal:** o Zapp nao documenta `/health` no repo, entao o painel nao sonda endpoint externo — deriva o estado do proprio ledger (`useChannelHealth`, card "Estado dos canais (24h)" na aba Provedores), que e o sinal que importa para o operador. **Ainda depende do dono:** as secrets `ZAPP_API_URL`/`ZAPP_API_KEY` nao existem no projeto; sem elas nenhum canal de WhatsApp envia e o botao de teste responde exatamente isso. 

### 134 — [L] Editor de templates
- [x] Prévia com dados de um pedido real, variáveis disponíveis, contador SMS, versionamento
- **Evidência:** editar M1 muda a próxima mensagem
  **Estado real:** aba **Templates** versiona de verdade (`useSaveTemplateVersion` insere `version+1` ativa e desativa as anteriores), com variaveis disponiveis, contador de segmentos SMS (160 caracteres) e previa `{{var}}`. **Prévia com pedido real entregue:** o editor tem um seletor "Prévia com dados de" que lista os 20 pedidos mais recentes e, escolhido um, monta o texto com os valores **daquele pedido** — `variaveisDoPedido` em `src/hooks/useMessagingOrderVariables.ts` espelha chave por chave `loadOrderVariables` do motor (`order_number`, `pickup_contact`, `delivery_contact`, `pickup_window`/`delivery_window` em horário de São Paulo, `pickup_location_link`, `pickup_notes`, `share_link`, `driver_name`, `pod_requirement`, `volume_count`, `next_stop_address`, `next_stop_contact`). Variável sem valor no pedido escolhido aparece listada em âmbar e o texto sai com o nome dela, igual ao comportamento real. Coberto por `useMessagingOrderVariables.test.ts` (4 casos: vocabulário, janela BRT, coordenada zerada ignorada, paradas/próximo stop).

### 135 — [L] Matriz evento × papel
- [x] Ligar/desligar, ordem de canais, prazo de fallback, exige resposta
- **Evidência:** desligar M10 para o motorista → nenhuma mensagem M10
  **Estado real:** aba **Rotas** liga/desliga cada evento, edita `fallback_after_min` e `reply_timeout_min`, e agora tambem edita a **ordem dos canais** (mover cima/baixo, remover, adicionar entre `whatsapp`, `sms`, `email`, `slack`, `n8n`) e o campo `requires_reply` - `RouteRow` em `src/pages/MessagingSettingsPage.tsx` + `useUpdateNotificationRoute`, que passou a filtrar por `(event, role)`, a chave real de `notification_routes` (14 eventos em producao). Corrigido tambem o `Salvar` que mandava `reply_timeout_min = 0` e era recusado pelo CHECK `reply_timeout_min IS NULL OR > 0`: o campo vazio agora vai como `null`. Validacao na UI: rota nao salva sem canal e rota que exige resposta exige prazo maior que zero.

### 136 — [L] Opt-outs
- [x] Listar, adicionar, remover com motivo (admin)
- **Evidência:** CRUD funcionando com RLS
  **Estado real:** aba **Opt-outs** lista, adiciona (telefone normalizado pelos digitos, mesma chave de `is_phone_opted_out`) e remove com motivo. Escrita/leitura so para admin — as policies de `notification_optouts` nao tem SELECT para operador, por isso a rota exige `admin`.

### 137 — [L] Uso e custo
- [x] Mensagens e custo por dia/mês/canal, barra do teto
- **Evidência:** números batem com `messaging_usage`
  **Estado real:** aba **Uso e custo** consome `messaging_month_cost_cents()` e os ultimos 60 registros de `messaging_usage` (mensagens, segmentos, custo por dia/canal) com barra do teto e aviso de teto nao definido.

### 138 — [L] Histórico de notificações no ledger
- [x] `NotificationHistoryPage` passa a ler `notification_messages`; `alerts_sent` fica só como legado
  **Estado real:** `useNotificationHistory` busca o ledger (`notification_messages`) e o legado (`alerts_sent`) em paralelo, mapeia o ledger para a timeline (`mapLedgerRow`, com evento, papel, provedor, tentativa e corpo) e une as duas fontes ordenadas por data, limitadas a 200 linhas - nenhum envio antigo sumiu da tela. Os cards de `useNotificationStats` somam as duas fontes (`read` conta como entregue; `expired`/`uncertain`/`suppressed` como falha). A pagina ganhou canal **SMS** (icone, cor, filtro), os status novos (`Na fila`, `Lida`, `Incerta`, `Expirada`, `Suprimida`) no badge e no filtro, e mostra o **corpo enviado** com o provedor no detalhe. Producao hoje: `notification_messages` = 0 linhas, `alerts_sent` = 0 linhas - migracao sem regressao de historico; o legado continua na uniao para quando voltar a ser escrito.
- **Evidência:** `NotificationHistoryPage.geo.test.tsx` adaptado e verde

### 139 — [L] Estados e testes das telas
- [x] Carregando, erro e vazio em todas as telas novas; vitest + tsc + eslint
- **Evidência:** CI verde (`lint-and-typecheck`, `test`, `build`)
  **Estado real:** a tela nova cobre carregando, erro com "tentar novamente", vazio e ausencia de config; `src/pages/MessagingSettingsPage.test.tsx` com 4 testes. `tsc` sem erros, `eslint` limpo, `vitest run src/pages src/hooks` = 30 arquivos / 167 testes verdes.

## Bloco 12 — Observabilidade, custo, LGPD e segurança (140–144)

### 140 — [L][Z] Métricas
- [x] % entregue, tempo até entregue, % fallback SMS, % motorista que confirmou, tempo de resposta do operador
- **Evidência:** painel com dados do piloto
  **Estado real (15/12/2026):** aba **Métricas** em `/settings/messaging` (`src/pages/messagingSettings/MetricasTab.tsx`, registrada em `MessagingSettingsPage.tsx`) consome `useMessagingMetrics` (`src/hooks/useMessagingMetrics.ts`), que lê o ledger `notification_messages` do período (limite de 5.000 linhas, com aviso de período truncado) e os avisos ao operador (`alerts` com `metadata.source = 'inbound_reply'`) e calcula as cinco medidas do requisito: **% entregue** (status terminais sobre tentativas que saíram do sistema), **tempo até entregue** (média de `delivered_at - sent_at`, ignorando outlier acima de 72 h), **% fallback SMS** (`fallback_of` preenchido), **% de motorista que confirmou** (distintos de `driver_id` com resposta inbound sobre distintos avisados) e **tempo de resposta do operador** (média de `acknowledged_at - created_at` dos badges). Cada número devolve `null` quando não há base no período, e a tela mostra "sem base" em vez de zero — zero mente. O cálculo é função pura, coberto por `useMessagingMetrics.test.ts` (6 casos: percentuais, outliers, nada entregue, badges não reconhecidos, truncamento). `vitest run src/hooks/__tests__/useMessagingMetrics.test.ts` = 6 passed; `tsc` limpo.
  **Observação de produção:** o painel mostra números reais do que estiver no ledger — hoje `shadow_mode = true`, então as linhas aparecem como `suppressed` e não entram em `tentativas`; a métrica acende de verdade quando o piloto sair da sombra.

### 141 — [L][Z] Alertas operacionais
- [x] Zapp caído, falha > 20 %, teto de SMS 80/100 %, fila morta de callbacks
- **Estado real:** `_shared/messaging/ops-alerts.ts:runMessagingOpsAlerts` roda no cron de 2 min de
  `check-driver-alerts` e cobre os quatro sinais: `MESSAGING_CHANNEL_DOWN` (provedor ligado em
  `messaging_settings` sem `ZAPP_API_URL`/`ZAPP_API_KEY` — o caso real de hoje), `MESSAGING_FAILURE_RATE`
  (>20 % de falhas em 60 min, com piso de 5 envios para não gritar com amostra de 1), teto 80/100 % (etapa 129)
  e `MESSAGING_CALLBACK_STUCK` (linha `queued` há mais de 15 min). Cada tipo tem deduplicação por alerta
  aberto + mês, então a varredura não repete aviso.
- **Pendência (regra 8):** os cinco tipos são novos no enum `alert_type` →
  `20261223120000_messaging_alert_types.sql` (só `ADD VALUE`) precisa de aprovação de DDL.
- **Evidência:** 10 testes em `ops-alerts.test.ts`; `deno check --node-modules-dir=none` limpo no módulo
  (os 2 erros de `contractVersion` em `check-driver-alerts/index.ts` são herdados do main)

### 142 — [x] LGPD
- [x] Telefone mascarado em log (`+55 41 9****-8888`), base legal registrada, retenção (etapa 84), exclusão a pedido do titular (`docs/LGPD_MENSAGERIA.md` + RPC `lgpd_esquecer_telefone`)
- **Estado real:** a máscara existe e está testada — `maskPhone()` em `_shared/phone.ts`
  devolve `+55 41 9****-8888` e `null` para número inválido (nunca uma máscara falsa), e os
  dois logs de envio (`[WhatsApp]` e `[SMS]` em `send-notification/index.ts`) já usam ela.
  Retenção está resolvida pela etapa 84 (`notification_messages_scrub_bodies` + cron, na
  migration da PR #283). Base legal, retenção e fluxo de exclusão estão em
  `docs/LGPD_MENSAGERIA.md`; a exclusão a pedido do titular é a RPC
  `public.lgpd_esquecer_telefone(text)` (migration `20261222091000`, DDL — aguardando
  liberação do dono): anula telefone e texto em `notification_messages` e **mantém**
  a linha de `notification_optouts`, porque apagá-la faria o número voltar a receber aviso.
- **Evidência:** 3 testes em `_shared/phone.test.ts` (PR #281); `grep` no log de envio não mostra dígitos completos

### 143 — [L][Z] Revisão de segurança
- [x] HMAC nos dois sentidos, rotação de chave testada, MFA nas telas, nenhum segredo em `VITE_*`
- **Evidência:** `docs/revisao-seguranca-mensageria.md` — checklist com arquivo:linha para cada item: entrada Lalamove (`lalamove-webhook/security.ts:8,33-38,63-97`, fail-closed, v2 e v3), entrada Zapp (`zapp-callback/security.ts:11,19-23,29-40` — `t/v1` + janela anti-replay de 5 min), entrada SMS (segredo compartilhado em tempo constante; Comtele/Zenvia não assinam o corpo, declarado em `sms-callback/index.ts:9`), saída Lalamove reassinada por tentativa (`lalamove-api/index.ts:209`), MFA por padrão (`ProtectedRoute.tsx:24`) com `/settings/messaging` admin+MFA (`App.tsx:203`), e só URL+chave publicável em `VITE_*` (`client.ts:6-7`). Prova de bundle: `npm run build` verde + `check-bundle-secrets.mjs` → "nenhum JWT service_role no bundle (175 arquivos) e .env.production so com chave anon". Policies das tabelas conferidas em Postgres real (`pg_policies`). **Falta:** rotação de chave real (exige secret e envio de teste, runbook em `docs/agentes/mensageria.md:69-70`) e o job `security` do CI — o Actions da conta está sem runner, então o verde não foi observado nesta PR.

### 144 — [L][Z] Runbook
- [x] `docs/agentes/mensageria.md`: número banido, conexão caída, provedor SMS fora, fila morta, rotação de chave
- **Evidência:** `docs/agentes/mensageria.md` criado e referenciado em `AGENTS.md` > "Serviços" (PR #281);
  guarda `scripts/ci/check-agents-md-integrity.mjs` passa com 8 seções

## Bloco 13 — Testes, piloto e liberação (145–150)

### 145 — [L] Feature flags e modo sombra
- [x] Flag por evento M1–M12 em `feature_flags`; `shadow_mode` grava o ledger sem enviar
- **Evidência:** 1 semana em sombra com ledger coerente com os pedidos
  **Estado real (09/12/2026):** `shadow_mode` está de ponta a ponta — `registry.ts` lê `messaging_settings.shadow_mode` (ausência = ligado, e `FALLBACK_SETTINGS` nasce em sombra: erro de leitura nunca vira envio), `dispatch.ts` decide igual e devolve `action: "shadow"`, e `notify-driver.ts` **grava a linha no ledger** com `status = "suppressed"` e `metadata.reason = "modo_sombra"` — o plano de sombra existe no banco, exatamente como a etapa pede. A flag por evento não foi criada em `feature_flags` de propósito: quem liga/desliga evento × papel é `notification_routes.enabled`, que já tem tela (aba **Rotas**, etapa 135) e é lido pelo motor antes de decidir; uma segunda flag em `feature_flags` daria duas verdades sobre o mesmo evento e a tela poderia dizer "ligado" enquanto o motor não envia. Registrado aqui para não voltar como pendência.
  **Falta:** a semana em sombra é operação (ligar `pilot_mode`/desligar sombra com número real), não código.

### 146 — [L][Z] E2E ponta a ponta
- [ ] Playwright + número E2E: pedido → M1 → resposta → timeline; harness SQL do motor
- **Evidência:** job `E2E (Playwright)` verde

### 147 — [L] Piloto interno
- [ ] Pedidos de teste com "motorista" = número interno, via `simulate-driver-movement`
- **Evidência:** M1–M12 recebidos e respondidos

### 148 — [L] Piloto real
- [ ] 1 semana só com M1, M5 e M8 + fallback SMS, número de logística (Z1)
- **Evidência:** relatório: entregues, lidos, fallback, respostas, custo

### 149 — [L] Liberação gradual
- [ ] Ligar M2–M4, M6, M7, M9–M12 em 2 ondas, olhando as métricas da etapa 140
- **Evidência:** flags ligadas e métricas estáveis por 7 dias

### 150 — [L][Z] Revisão de 30 dias e encerramento do plano
- [ ] Ajustar templates e prazos com os dados reais; marcar o plano como concluído no cabeçalho
- **Evidência:** cabeçalho atualizado; pendências restantes viram itens em `docs/agentes/pendencias-dono.md`

---

## Ordem de execução recomendada (caminho crítico)

1 → 2/3 → 11–20 → 21–33 → 37–40 → 51–55 → 73 → 85–92 → 96 → 99/101/108 → 145 → 147 → 148.
SMS (119–130) anda em paralelo a partir da etapa 4; telas (131–139) a partir da etapa 73.
