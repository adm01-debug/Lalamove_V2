# ADR 006: Zapp Web V2 como gateway único do WhatsApp

## Status
Aceito — 2026-12-12 (etapa 9 do `docs/planos/PLANO_MENSAGERIA_MOTORISTAS_ZAPP_SMS_150_ETAPAS.md`).

## Contexto

Ao planejar a mensageria aos motoristas (22/11/2026) o sistema tinha o pior dos dois
mundos: o Lalamove já *preferia* o Zapp, mas nada funcionava. Os achados A1–A14 do plano,
conferidos no código:

- **A1/A2** — `send-notification` já escolhe o Zapp quando `ZAPP_API_URL`/`ZAPP_API_KEY`
  existem (`zappChannelFromEnv()`, `send-notification/index.ts:1279`), e o cliente
  `_shared/channels/zapp.ts` chama `POST /messages/send-text` (`:289`) e
  `/messages/send-media` (`:310`) com `Authorization: Bearer`.
- **A3/A4** — esse endpoint não existia no Zapp: a API pública responde
  `410 Public API is disabled` e todo envio exigia **usuário humano logado**
  (`enqueue_outbound_message` + permissão `send_messages`). Máquina não conseguia falar.
- **A5/A6** — nenhum secret de WhatsApp/SMS no projeto do Lalamove e
  `alerts_sent` com 0 linhas: em produção **nenhum WhatsApp jamais saiu**.
- **A8** — opt-out quebrado: `notification_optouts`/`is_phone_opted_out` não existiam no
  banco e o envio era *fail-open* (mandava mesmo assim).
- **A10** — o Zapp tinha **um único número** para comercial e logística.
- **A11** — o Zapp já tinha as peças certas (fila com lease, `client_message_id`,
  reconciliação de efeito incerto, `outbox_events`, `queues`, blacklist, templates).

Duas verdades sobre o mesmo número era o risco real: se o Lalamove falasse direto com a
Evolution, o operador não veria a conversa do motorista, e o mesmo número poderia ser
bloqueado por dois emissores com ritmos diferentes.

## Decisão

1. **O Zapp é o dono único do WhatsApp.** O Lalamove nunca chama a Evolution em produção;
   todo WhatsApp sai por `_shared/channels/zapp.ts`.
2. **Autenticação máquina-a-máquina** (Bearer `zik_…` emitido pelo Zapp, com escopo,
   conexão permitida e rate limit). Callbacks do Zapp para o Lalamove são assinados por
   HMAC (`X-Zapp-Signature`) e o Lalamove não reenvia em resultado ambíguo.
3. **O ledger `notification_messages` é a verdade do Lalamove**; a conversa no inbox do
   Zapp continua sendo o que a operação vê e responde.
4. **Idempotência ponta a ponta** por `client_message_id` (gerado no Lalamove, único por
   mensagem e por canal).
5. **Canal caiu → fallback SMS automático**, nunca silêncio; motorista com pedido ativo
   não entra em horário de silêncio.
6. **Número dedicado de logística** (Z1) separado do comercial, no Zapp.
7. **Nenhum segredo de mensageria em `VITE_*`** — só em secret de edge.

## Consequências

- Um canal novo (SMS, e-mail) não pode ser ligado direto na Evolution: entra como
  `SmsChannel`/`TextChannel` no Lalamove ou como recurso do Zapp — o dono do número é
  sempre um só.
- O Lalamove depende do contrato do Zapp (`integration-messages` + callbacks). Mudança
  incompatível exige versão nova (`X-Api-Version`), não alteração silenciosa.
- Sem `ZAPP_API_*`/`SMS_*` nos secrets, o despacho grava `suppressed` no ledger em vez de
  fingir envio — o operador vê ausência, não sucesso falso.
- O inbox do Zapp (fila "Logística") passa a ser parte do fluxo operacional, com dono e
  horário definidos (Z4).
- Diagnóstico de "mensagem não chegou" começa no ledger do Lalamove e continua no status
  do Zapp, nessa ordem.

## Alternativas descartadas

- **Lalamove → Evolution direto.** Duas verdades sobre o mesmo número, conversa fora do
  inbox do operador, opt-out e ritmo anti-banimento duplicados. Era o estado de fato antes
  do plano (Evolution existia como canal de fallback) e é o que este ADR encerra.
- **n8n como gateway.** Já usado para outras integrações; não tem fila com lease,
  reconciliação nem inbox humano.
- **Abrir a API pública do Zapp.** Autenticação por sessão humana não serve para
  servidor-a-servidor; expor a API pública amplia a superfície sem resolver o problema.
- **SMS como canal primário.** Custo por segmento e sem two-way real; fica como fallback.

## Referências

- `docs/planos/PLANO_MENSAGERIA_MOTORISTAS_ZAPP_SMS_150_ETAPAS.md` (achados A1–A14, Z1–Z12)
- `docs/integracoes/zapp-lalamove.md` — mapa de responsabilidades por repositório
- `supabase/functions/_shared/channels/zapp.ts`, `_shared/messaging/`,
  `send-notification/index.ts`, `zapp-callback/index.ts`, `sms-callback/index.ts`
- `docs/adr/004-contratos-edge-v2.md`