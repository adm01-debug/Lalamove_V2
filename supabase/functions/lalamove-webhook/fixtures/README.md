# Fixtures do contrato de webhook (AI-0.4)

O item AI-0.4 da auditoria pede "capturar o contrato real de webhook no sandbox".
Nao ha credencial de sandbox neste projeto (`LALAMOVE_SANDBOX_KEY`/`SECRET` nao
existem nos secrets), entao **estas fixtures nao sao capturas de rede**. Elas sao
o contrato reconstruido a partir do codigo que o consome, campo a campo, e cada
arquivo diz de onde veio cada campo.

Por que mesmo assim valem: o webhook e o unico ponto onde um payload externo
escreve no banco. Um erro de leitura aqui nao da erro — grava estado errado. As
fixtures travam o formato que o parser aceita hoje, para que uma mudanca de
leitura num campo nao passe silenciosa. Quando o dono validar as credenciais de
sandbox, o passo e **substituir o conteudo, nao o teste**: `contract.test.ts`
continua igual.

## Origem de cada campo

| Campo | Origem | Onde o codigo le |
|---|---|---|
| `event` | schema `lalamoveWebhookV1` (`_shared/schemas.ts:16`) | `index.ts` `payload.event` → `eventType` maiusculo |
| `orderId` | schema v1 | `index.ts` `lalamoveOrderId` |
| `timestamp` | schema v1 | janela de replay (`replayWindow.ts`) |
| `data` | schema v1 (`z.unknown()`) | cada case abaixo |
| `eventId` | schema `lalamoveWebhookV2` | dedup por id de evento |
| `apiVersion` | schema v2 | selecão de versao do contrato |

Campos de `data` por evento, lidos em `lalamove-webhook/index.ts`:

- `DRIVER_ASSIGNED` / `DRIVER_CHANGED`: `data.driverId` (ou `driver_id`),
  `data.driverName`, `data.driverPhone`
- `ORDER_STATUS_CHANGED`: `data.status`, `data.previousStatus`, `data.stopIndex`,
  `data.reason`, e `data.order.status` (formato da v3)
- `ORDER_PICKED_UP`: `data.stopIndex`
- `ORDER_CANCELLED`: `data.reason` (com fallback para `payload.reason`)

Status aceitos por `mapLalamoveStatus` (`_shared/orderStatus.ts:35-49`):
`ASSIGNING_DRIVER`, `ON_GOING`, `PICKED_UP`, `DELIVERING`, `COMPLETED`,
`CANCELED`, `CANCELLED`, `REJECTED`, `EXPIRED`. Qualquer outro valor e ignorado
de proposito (nao vira `ON_GOING`).

## Arquivos

- `driver-assigned.v2.json` — motorista atribuido, com telefone fora de E.164
  (o caso que a etapa 99 normaliza)
- `order-status-changed.v3.json` — formato da v3: tudo como
  `ORDER_STATUS_CHANGED` com o status em `data.order.status`
- `order-picked-up.v1.json` — coleta concluida numa parada
- `order-cancelled.v1.json` — cancelamento com motivo
- `unknown-status.v2.json` — status que o mapa nao conhece (deve ser ignorado)
