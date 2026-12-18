# Mensageria — motoristas, Zapp e SMS

Runbook da comunicação com motorista, contato de coleta e contato de entrega (plano de 150 etapas).
Vale para quem está de plantão e precisa decidir em minutos, sem ler código.

## O caminho de uma mensagem

1. Um evento nasce no banco: trigger `geo_evaluate_tracking`, webhook da Lalamove ou job da fila.
2. `send-notification` resolve a rota evento × papel e o canal (`_shared/messaging/dispatch.ts`,
   `findRoute`), aplica idempotência, horário de silêncio (exceto motorista com pedido ativo) e limite
   por motorista, e despacha.
3. O canal é o Zapp (WhatsApp) por padrão. SMS só entra como contingência: número inválido, contato
   bloqueado, opt-out, instância fora do ar.
4. O destino final fica em `alerts_sent` (tabela em produção). O envio só sai **depois** de a linha
   nascer `queued` (`_shared/messaging/notify-driver.ts`): evento repetido devolve `duplicate` sem
   chamar o provedor. O ledger `notification_messages` (migration
   `20261125120000_notification_ledger.sql`) **existe e é escrito pelo `zapp-callback`**, não pelo
   envio: ele registra o que voltou do provedor (entregue, lido, resposta), não o que saiu. Para
   "saiu?", a fonte é `alerts_sent`; para "voltou?", `notification_messages`. A tela de histórico
   (etapa 138) segue pendente.
5. A resposta do motorista chega pelo `zapp-callback` (HMAC + janela anti-replay em
   `zapp-callback/security.ts`), que grava no ledger `notification_messages`
   (`20261125120000_notification_ledger.sql`). O dígito do template ("1 = coletado /
   2 = problema") não casa com palavra-chave nenhuma, então `_shared/messaging/inbound-event.ts`
   traduz a opção para a frase canônica antes de classificar (`_shared/messaging/inbound.ts`). O plano
   sai de `_shared/messaging/inbound-actions.ts` e quem grava é `zapp-callback/inbound-exec.ts`:
   carimbo no pedido, evento de rastreio, incidente, opt-out ou badge para o operador. Efeito que
   falha fica registrado no log e não derruba o webhook (o Zapp não reenvia).

## Número banido ou instância caída no Zapp

Sintoma: `[WhatsApp]` com erro `instance_unavailable`, `unauthorized` ou `recipient_blocked`; o motorista
diz que não recebeu nada.

- `instance_unavailable` / erro HTTP do Evolution → o SMS entra na hora (fallback imediato) quando
  `SMS_PROVIDER_API_KEY` está configurado. Sem ele, o envio falha visível no ledger, não some.
- `recipient_blocked` / `invalid_number` → o número está errado no cadastro. Corrija o telefone do
  motorista; o próximo envio resolve.
- Número banido pelo WhatsApp: **não existe rota de código para isso**. O caminho é abrir um número novo,
  trocar `ZAPP_INSTANCE_NAME`/QR no app do Zapp e rodar um envio de teste pela tela Admin > Mensageria.

## Provedor de SMS fora do ar

- `SMS_PROVIDER` escolhe o provedor (`comtele` padrão, `zenvia`). Sem `SMS_PROVIDER_API_KEY` não há SMS:
  `smsChannelFromEnv()` devolve `null` de propósito, para nunca existir canal quebrado.
- Trocar de provedor = mudar as duas variáveis e redeployar `send-notification`; nada no banco muda.
- Custo por segmento vai para `messaging_usage` (etapa 129). A tabela **existe** em produção desde a
  migration `20261126120000_messaging_foundation.sql`; a frase anterior ("pendente de DDL") estava errada.

## Fila morta de callbacks

Sintoma: mensagem aparece como `sent` e nunca vira `delivered`/`read`.

- O callback do Zapp exige HMAC válido e janela anti-replay (`zapp-callback/security.ts`). Relógio
  errado no provedor derruba tudo: confira `ZAPP_CALLBACK_SECRET` e o timestamp do payload.
- Callback repetido é inofensivo: `notification_messages.provider_message_id` tem índice único
  (`notification_messages_provider_message_id_key`, parcial `WHERE provider_message_id IS NOT NULL`)
  e o ledger descarta duplicata.
- Callback fora de ordem não perde evento: `provider_sequence` + `occurred_at` decidem o que vale.
- Fila morta de verdade aparece quando a edge `zapp-callback` está fora ou recusando assinatura: a
  mensagem fica em `sent` em `alerts_sent` e nada chega ao ledger. Confira o log da função no painel
  Supabase antes de suspeitar do provedor.

## Rotação de chave

- `ZAPP_CALLBACK_SECRET`: gere ≥32 caracteres. A troca é **sem janela de queda**: ponha o segredo atual em
  `ZAPP_CALLBACK_SECRET_PREVIOUS`, troque `ZAPP_CALLBACK_SECRET` pelo novo, troque no painel do Zapp e, quando o
  log parar de emitir `rotacao pendente`, remova o `_PREVIOUS`. Enquanto os dois existirem, os dois valem.
- `SMS_PROVIDER_API_KEY`: rotacione no provedor, atualize o secret e redeploye `send-notification`.
- `ZAPP_API_KEY`: idem. Depois de qualquer rotação, mande uma mensagem de teste pela tela Admin > Mensageria.

## Opt-out do motorista

- O motorista escreve SAIR (ou PARAR, descadastrar). **CANCELAR não é opt-out**: para ele, cancelar é
  recusar aquela corrida, e tratá-lo como saída tirava o motorista do briefing para sempre.
- O reconhecimento está em `_shared/messaging/inbound.ts` (`isOptOutKeyword`). O leitor do bloqueio é
  `is_phone_opted_out()`, chamado no `send-notification` antes de qualquer envio.
- O descadastro feito no próprio Zapp chega por `contact.optout` e é gravado em `notification_optouts`
  (`zapp-callback/payload.ts`), junto com o da resposta SAIR — os dois valem no mesmo bloqueio.
- Reativar um número é feito pela aba Opt-outs da tela Admin > Mensageria
  (`src/pages/messagingSettings/OptoutsTab.tsx`, etapa 136, implementada).

## Avisos que não vêm da Lalamove (cron do Guardian)

`check-driver-alerts` roda no pg_cron a cada 2 min (`cron.job` 29) e é quem dispara o que não nasce de
webhook. As regras ficam em `_shared/messaging/auto-notices.ts`:

- **M2 — confirmação com prazo (etapa 102):** 2 min depois do aviso de atribuição (a linha
  `DRIVER_ASSIGNED` outbound do ledger é a base, não o pedido com motorista), o motor pede
  "1 = coletado / 2 = problema" ao motorista que ainda não tem `driver_pickup_confirmed_at`.
  Vencido o `reply_timeout_min` da rota (5 min em produção) **sem nenhuma resposta inbound**, o pedido
  vira alerta interno `DRIVER_NO_CONFIRMATION` no painel — uma linha por pedido, o alerta aberto é a
  trava do cron. O JSON de retorno da função expõe `confirmations` e `noConfirmations` para conferir
  em runtime.
- **M11 — lembrete do agendado (etapa 111):** 30 min antes da coleta.
- **M6 — próxima parada (etapa 106):** só em pedido com 3+ paradas.

Pedido coletado, cancelado, concluído ou sem motorista não gera nada disso.

## Fallback por tempo (WhatsApp sem leitura → SMS)

**Não está no ar.** O envio imediato de SMS quando o Zapp recusa (número inválido, contato
bloqueado, instância fora do ar) funciona. Mas o **SMS de contingência depois de 10 minutos** para
quem recebeu no WhatsApp e não leu **não existe**: o ledger `notification_messages` já registra a
leitura devolvida pelo `zapp-callback`, mas nada agenda o reenvio por SMS a partir dele.

- O desenho está escrito e testado em `_shared/messaging/router.ts` (`resolveChannels`,
  `shouldFallback`, `suppressionReason`), mas **nenhum código o chama** — só os testes. A rota que
  roda hoje é a de `dispatch.ts` (`findRoute`); as três funções acima são a versão que enxerga o
  resultado de cada canal e decide o fallback por tempo, e essa ninguém ligou.
- Ligar isso exige um estado de envio que saiu e não foi confirmado. O gancho natural é o
  `job_queue`: ao despachar por WhatsApp um evento com `fallback_after_min > 0`, enfileirar um job com
  `dedup_key` do `clientMessageId` e `next_retry_at = agora + fallback_after_min`, cancelando-o quando
  a confirmação de leitura chegar (o que depende do `zapp-callback` gravar o evento de leitura no
  pedido/alerta). O molde do reenfileiramento já existe em `send-notification/index.ts` (bloco de
  horário de silêncio, `dedup_key: deferred:<id>`).
- Enquanto isso, motorista que não lê o WhatsApp **não recebe nada por SMS**. Se o plano de operação
  depende disso, o caminho manual é ligar para o motorista.

**Divergência a conhecer:** `applyQuietHours` (mesmo arquivo) não é código morto por acaso — ela
carrega a regra "motorista com pedido ativo nunca espera" (`router.ts:238-245`) e o caminho vivo
(`dispatch.ts:123`) aplica a mesma isenção. São duas implementações da mesma regra; se uma mudar,
a outra precisa mudar junto.

## O que existe hoje

Foi tudo implementado; a versão anterior deste trecho listava como pendente o que já estava no ar.

- **Tabelas** (conferidas em produção em 16/12/2026, via Management API): `messaging_settings`,
  `message_templates`, `notification_routes`, `messaging_usage` e `notification_messages`.
- **Tela Admin > Mensageria** (`/settings/messaging`, `src/pages/MessagingSettingsPage.tsx`, role admin + MFA)
  com as abas Templates, Rotas por evento e papel, Opt-outs, Uso/custo, Provedores e Ledger
  (`src/pages/messagingSettings/`).
- **Histórico de notificações** (`/notification-history`, `src/pages/NotificationHistoryPage.tsx`,
  role viewer) lendo o ledger `notification_messages`.
- **Edge `zapp-callback`** (`supabase/functions/zapp-callback/`) fechando o retorno do Zapp.
- **Provedor de SMS**: `SMS_PROVIDER` (`comtele`/`zenvia`); sem `SMS_PROVIDER_API_KEY`, `smsChannelFromEnv()`
  devolve `null` de propósito, para nunca existir canal quebrado.

O que segue valendo é a regra do parágrafo seguinte: a configuração gravada no banco manda; variável de
ambiente é o padrão de fábrica, não a única forma.
