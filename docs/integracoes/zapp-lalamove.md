# Fronteira Lalamove V2 ⇄ Zapp Web V2 na mensageria

Etapa 10 do `docs/planos/PLANO_MENSAGERIA_MOTORISTAS_ZAPP_SMS_150_ETAPAS.md`.
Decisão de arquitetura: `docs/adr/006-zapp-gateway-mensageria.md`.

Regra de ouro: **cada assunto tem um dono**. O que é do Zapp não é reimplementado aqui, e
o que é do Lalamove não vira "só mais uma tela" no Zapp.

## Quem faz o quê

| Assunto | Dono | Onde vive |
| --- | --- | --- |
| Número de WhatsApp, conexão Evolution, saúde da instância | Zapp | `whatsapp_connections`, `connection-health-check` |
| Fila de envio, lease, ritmo anti-banimento, pausa em 429 | Zapp | `messages`, `claim_outbound_message`, `message-delivery` |
| Conversa e atendimento humano (fila "Logística") | Zapp | inbox + `queues` |
| Opt-out global do número (WhatsApp) | Zapp | `talkx_blacklist`, `talkx_optout_keywords` |
| Autenticação M2M, escopos, auditoria do cliente de integração | Zapp | `integration_clients` |
| Callbacks de status e de resposta (assinatura HMAC) | Zapp emite → Lalamove recebe | `zapp-callback` |
| Texto de cada mensagem (M1–M12), variáveis, versão | Lalamove | `message_templates`, `_shared/messaging/registry.ts` |
| Roteamento evento × papel, silêncio, dedupe, teto de custo | Lalamove | `_shared/messaging/` |
| Ledger de envio e custo | Lalamove | `notification_messages`, `messaging_usage` |
| Fallback para SMS (DLR e resposta) | Lalamove | `_shared/channels/sms.ts`, `sms-callback` |
| Estado de canal do motorista | Lalamove | `drivers.whatsapp_status` e correlatos |
| Notificação interna da operação (push/painel) | Lalamove | `alerts`, `alert_configurations` |

## Contrato (superfície que o Lalamove consome)

- Envio: `POST {ZAPP_API_URL}/messages/send-text` e `/messages/send-media`, com
  `Authorization: Bearer zik_…` — implementado em `_shared/channels/zapp.ts` (`:289`, `:310`).
  O cliente manda `client_message_id` (UUID, obrigatório), `correlation`
  (`source`, `order_id`, `event`, `role`, `recipient_ref`) e `expires_at`.
  (`source`, `order_id`, `event`, `role`, `recipient_ref`) e `expires_at`.

  O canal `zapp.ts` tambem implementa o resto da superficie de envio do contrato no
  transporte direto: `sendLocation` (`/messages/send-location`), `sendContact`
  (`/messages/send-contact`), `sendChoice` (`/messages/send-choice`) e as leituras
  `getMessage` (`GET /messages/{id}`) e `health` (`GET /health`), com validacao local
  dos limites do YAML. Pela porta unica (`external-send-message`), que so transporta
  texto e midia por URL, esses metodos devolvem `unsupported_by_port` — nao existe
  caminho alternativo.
- Resposta aceita: `202 {message_id, status:'queued'}`; erro com código estável
  (`invalid_number`, `instance_unavailable`, `rate_limited`, `recipient_blocked`,
  `receipt_unconfirmed`, `provider_rejected`, `media_invalid`) — o mapa
  código → ação está em `ERROR_CODE_ACTIONS` (`zapp.ts:22`).
- Callbacks: `message.status` e `message.inbound`, com `X-Zapp-Signature: t=…,v1=…`,
  janela anti-replay de 5 min e `sequence` crescente. Recebidos por `zapp-callback`,
  que grava no ledger `notification_messages` (`zapp-callback/index.ts:76`).
- Idempotência: mesmo `client_message_id` do mesmo cliente → `200 {idempotent:true}`;
  corpo diferente com o mesmo id → `409 idempotency_conflict`.
- Versão: header `X-Api-Version` (inteiro, `1`; ausente = 1). O Lalamove envia
  `X-Api-Version: API_VERSION` (`_shared/channels/zapp.ts`) no transporte direto e na porta única, e
  `zapp-callback` ecoa o mesmo número na resposta. Mudança incompatível só em versão nova — a checagem
  C8 de `scripts/ci/contrato-zapp.mjs` reprova quando `info.version` do YAML diverge do código.
- **Integridade do documento:** `docs/integracoes/zapp-messaging-api.yaml` é a
  fonte única, e o SHA-256 dele está fixado em `scripts/ci/contrato-zapp.mjs`
  (`CONTRATO_SHA256`, hoje `465c2adc…2d17`). O job `Deno Contract Tests` reprova
  quando o YAML muda sem bump do pin, e confere que eventos, status, códigos,
  ações e o mapa HTTP→código do YAML são idênticos ao código
  (`zapp-callback/payload.ts`, `_shared/channels/zapp.ts`). Mudou o contrato:
  bumpar o hash **e** avisar o lado Zapp no mesmo PR — o Zapp fixa o mesmo número
  na cópia dele.

## Invariantes que os dois lados precisam respeitar

1. **Uma verdade sobre o número.** O Lalamove nunca fala com a Evolution em produção;
   hoje o canal Evolution sobrevive apenas como fallback de desenvolvimento.
2. **Nenhum reenvio cego.** Resultado ambíguo (`receipt_unconfirmed`/`uncertain`) não
   vira retry no Lalamove — pode haver SMS se o evento for crítico.
3. **Sem secret, sem envio.** Faltando `ZAPP_API_*` ou `SMS_*`, o despacho grava
   `suppressed` no ledger; nunca registra `sent` sem prova.
4. **Opt-out vale nos dois sentidos** e é consultado antes de qualquer canal.
5. **Segredo de mensageria nunca em `VITE_*`.**

## Diagnóstico de "a mensagem não chegou"

1. Ledger do Lalamove: existe linha? qual `status`, `error_code`, `fallback_of`?
2. Se `suppressed` → flag de piloto/sombra, opt-out, silêncio ou secret ausente.
3. Se `sent` → conferir status no Zapp (`messages`), depois DLR/callback.
4. Se nada existe → o evento não foi emitido: olhar `lalamove-webhook`/`check-driver-alerts`.

## Pendente do lado Zapp (outro repositório)

`integration_clients`, chave `zik_`, `integration-messages` + `enqueue_integration_message`,
`integration-delivery-worker`, `integration-callbacks`, fila "Logística", correlação do
inbound — etapas 21–72 do plano. Até lá o Lalamove grava `suppressed`/erro e a operação
continua usando o fluxo atual.
## Porta unica do ecossistema (decisao do dono, 14/12/2026)

O coordenador do ecossistema determinou um endereco so para mensagem entre os sistemas Promo:
`POST {ZAPP_EXTERNAL_SEND_URL}` = edge `external-send-message` do Zapp Web, header
`x-cron-secret: <EXTERNAL_SEND_SECRET>`. Contrato completo no repositório do Zapp Web
(arquivo `canal-mensagens-zapp.md`, em `docs/integracoes/` de lá).

Implementado em `_shared/channels/zapp.ts` (`postViaPort`):

| Variavel | Papel |
| --- | --- |
| `ZAPP_EXTERNAL_SEND_URL` | URL da edge `external-send-message` |
| `ZAPP_EXTERNAL_SEND_SECRET` | `EXTERNAL_SEND_SECRET` do Zapp (>= 16 caracteres) |
| `ZAPP_EXTERNAL_SEND_PROJECT` | slug do consumidor; padrao `lalamove` (ja aceito pelo CHECK) |

Payload montado pelo Lalamove: `action: "send"`, `project`, `text`, `request_id` =
`clientMessageId` do ledger (que inclui o **id do alerta**: dois alertas do mesmo tipo no
mesmo pedido sao dois avisos) e o publico, sempre explicito:

| Destino | Campos |
| --- | --- |
| Grupo de trabalho | `audience: "group"` + `group_keys: [chave cadastrada]`; sem chave cadastrada, `group_jids: ["<digitos>@g.us"]` |
| Colaborador | `audience: "collaborator"` + `recipients: [{ email }]` (e-mail do portal/espelho do DP) |
| Motorista / cliente, colaborador sem e-mail | `audience: "collaborator"` + `recipients: [{ phone }]` (E.164) |

`driver` **nao existe** como publico no contrato: motorista e cliente sempre saem como pessoa
(`audience: "collaborator"`), identificados pelo telefone. O e-mail e o caminho normal — ele
resolve o colaborador em `external_collaborators` (ativo), enquanto o telefone E.164 funciona
como caminho legado e depende de o numero ja estar vinculado a uma instancia. Por isso o
Lalamove manda e-mail quando o colaborador tem um, e cai no telefone so quando nao tem;
sem telefone **e** sem e-mail o destino vira `recipient_unmapped`. Telefone nunca e inferido a
partir do e-mail (o Zapp nao faz essa ponte).

Com a porta configurada **nao existe caminho alternativo**: porta fora do ar ou recusa e falha
da entrega (registrada no ledger), nunca transporte direto. Sem
`ZAPP_EXTERNAL_SEND_URL`/`SECRET` (so desenvolvimento) o canal segue em `/messages/send-text`.

Midia (`sendMedia`) tambem sai pela porta: `text` vira a legenda e a imagem vai em
`media.url`. O contrato aceita **URL** de ate 2048 caracteres, nao base64 — imagem maior e
recusada com `media_unsupported_by_port` (o texto do alerta continua saindo), nunca enviada por
baixo da porta.
