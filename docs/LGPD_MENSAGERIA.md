# LGPD na mensageria (etapa 142)

Documento de processo da mensageria ao motorista e aos contatos do pedido
(WhatsApp via Zapp, SMS via Comtele/Zenvia). Fecha a etapa 142 do
`docs/planos/PLANO_MENSAGERIA_MOTORISTAS_ZAPP_SMS_150_ETAPAS.md`.

## Dados tratados

| Dado | Onde vive | Por que existe |
|---|---|---|
| Telefone do motorista | `drivers.phone` (fonte: Departamento Pessoal) | destinatário do aviso |
| Telefone do responsável da coleta / recebedor | `lalamove_orders.pickup_contact_phone`, `delivery_contact_phone` | contato operacional do pedido |
| Texto da mensagem (prévia de 280 caracteres) | `notification_messages.body_preview` | auditoria de o que foi dito, sem guardar o corpo inteiro |
| Status de entrega/leitura, custo, segmentos | `notification_messages` | prova de envio e conciliação de custo |
| Pedido de descadastro | `notification_optouts` | não voltar a enviar a quem pediu para sair |
| Resposta do motorista (texto cru, até 280) | `notification_messages` (inbound) e `alerts.metadata.text` | tratar a resposta na operação |

Nenhum dado de mensageria é compartilhado com terceiros além dos provedores de
canal (Zapp, Comtele, Zenvia), que atuam como operadores e só recebem o telefone
e o texto da mensagem daquele envio.

## Base legal

- **Execução de contrato de transporte** (art. 7º, V): aviso de atribuição,
  coleta, entrega, cancelamento, edição e multi-paradas são condição para o
  motorista executar a corrida.
- **Legítimo interesse** (art. 7º, IX): chegada, atraso, lembrete de comprovante
  e checagem de parada — reduzem risco operacional e prejuízo ao cliente.
- **Obrigação legal/regulatória** (art. 7º, II): guarda do comprovante de entrega
  e do registro de envio para defesa em reclamação.
- **Consentimento não é usado**: o opt-out vale sempre e é honrado em qualquer
  canal, independente de base legal (art. 18, §§ 4º e 5º).

## Retenção

- `notification_messages_scrub_bodies(90)` + `pg_cron` diário (04:25) zera
  `body_preview`/mídia acima de 90 dias e mantém os metadados (etapa 84,
  migration `20261125120000_notification_ledger.sql`).
- `notification_optouts` é permanente por natureza: é o registro do pedido do
  titular e a trava contra novo envio.
- Alertas (`alerts`) seguem a retenção das telas operacionais; o texto cru da
  resposta fica limitado a 200 caracteres em `metadata.text`.

## Exclusão a pedido do titular

`public.lgpd_esquecer_telefone(p_phone text)` (migration
`20261222091000_lgpd_esquecer_telefone.sql`) executa, em uma chamada:

1. anula `recipient_phone` e `body_preview` de `notification_messages` do
   telefone e marca `metadata.lgpd_esquecido = true`;
2. mantém a linha de `notification_optouts` e reescreve o motivo como
   "pedido LGPD do titular" — apagar essa linha faria o número voltar a receber
   aviso, o oposto do pedido;
3. devolve `{ telefone, mensagens_anonimizadas, optouts_mantidos }`.

A função é `security definer` com `search_path` fixo e execução restrita a
`service_role`: o cliente (painel) não pode chamá-la, e a operação roda pelo
mesmo caminho de service role dos outros jobs.

O que **não** é responsabilidade deste repositório: os dados cadastrais do
motorista (nome, CPF, telefone) vivem no Departamento Pessoal e chegam aqui por
espelho; a exclusão cadastral é feita na fonte, e o espelho acompanha.

## Mascaramento em log

`maskPhone()` (`supabase/functions/_shared/phone.ts`) devolve
`+55 41 9****-8888` e `null` para número inválido — nunca uma máscara falsa. Os
dois logs de envio (`[WhatsApp]` e `[SMS]` em `send-notification/index.ts`) e os
alertas abertos por resposta do motorista usam essa máscara; o telefone completo
fica só nas tabelas, nunca na saída de log.
