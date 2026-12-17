# Canais de alerta: diagnóstico medido (17/12/2026)

Medição feita direto no banco de produção (`iecgydonctmabiijadsf`) e na leitura do
código de `supabase/functions/send-notification/index.ts`. Este documento existe
porque o alerta crítico do sistema **não sai do sistema** hoje — e o motivo não é
código, é credencial e destino.

## O que foi medido

| Medida | Valor |
|---|---|
| Alertas CRÍTICOS criados em 30 dias | **251** |
| Alertas WARNING criados em 30 dias | 61 |
| Mensagens de notificação entregues em 30 dias (`notification_messages`) | **0** |
| Configurações de alerta | 22 (21 habilitadas) |
| Configurações com algum destino cadastrado | **0** |
| Configurações com `notify_whatsapp`/`notify_email` ligado | **0** |
| Provedor de e-mail (`RESEND_API_KEY`) nas secrets | **ausente** |
| Provedor WhatsApp (`EVOLUTION_*` / `ZAPP_API_*`) nas secrets | **ausente** |
| `bitrix24_tokens` (canal de tarefa) | **tabela vazia** |
| Administradores reais com telefone no espelho do DP | **0 de 2** |

## Cadeia de envio (está completa)

1. O alerta é gravado em `alerts`.
2. `escalate-alerts` e `check-driver-alerts` chamam `send-notification`.
3. `send-notification` lê `alert_configurations` e despacha por WhatsApp, e-mail,
   Slack, Zapp, N8N ou Bitrix24.
4. `test-notification` prova um canal sob demanda e devolve o motivo exato
   (`Canal Zapp nao configurado...`, `Remetente de email nao configurado`).

Nenhum passo falta. O que falta é: **nenhum canal ligado, nenhum destino
cadastrado e nenhum provedor contratado.**

## Efeito no negócio

O alerta crítico morre em silêncio. `send-notification` retorna
`success: true` com `"No notification channels configured"` (índice.ts ~929),
o que faz o cron parecer saudável. É o mesmo padrão do incidente da sessão UAPI:
sucesso falso.

O que **funciona** sem provedor externo: a central de alertas dentro do app —
`AlertsPage` com realtime, som para CRITICAL, push do navegador e contador na
barra lateral (`useRealtimeSubscriptions.ts:210-226`, `useSidebarCounts.ts`).
Quem tem o app aberto é avisado; quem não tem, não.

## O que precisa ser decidido/feito pelo dono

1. **Contratar um caminho de envio.** O menor esforço é e-mail via Resend
   (`RESEND_API_KEY` + `EMAIL_FROM`); o alinhado com a decisão do dono de
   14/12/2026 é WhatsApp pelo Zapp Web V2 (`ZAPP_API_URL`, `ZAPP_API_KEY`,
   `ZAPP_INSTANCE_NAME`, opcional `ZAPP_EXTERNAL_SEND_URL`/`ZAPP_EXTERNAL_SEND_SECRET`
   para a porta única do ecossistema).
2. **Informar pelo menos um telefone e um e-mail reais** para o destinatário
   dos alertas críticos. A tela Configurações de Alertas já aceita os dois, e
   avisa em vermelho quando há canal ligado sem destino
   (`AlertConfigurationsPage.tsx:257-280`).
3. **Ligar `INTEGRATION_FAILURE`**, que hoje está desabilitado apesar de ser o
   tipo que mais dispara (93 avisos de assinatura HMAC inválida em 30 dias).

Depois de 1 e 2, o caminho de prova é o botão de teste do cartão de cada alerta
(`test-notification`), que responde o motivo real da falha em vez de silêncio.

## Por que não virei isto em código

Não há código a escrever: a tela valida, a edge despacha, o teste diagnostica.
Qualquer alteração de código aqui seria simulação de envio — o que o dono
proíbe. Este documento registra o achado para que o próximo agente não refaça a
medição.