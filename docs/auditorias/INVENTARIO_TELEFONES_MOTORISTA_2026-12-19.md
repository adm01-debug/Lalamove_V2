# Inventário de telefones de motorista — produção 2026-12-19

Escopo: item 516 (MSG-007). Medição **somente leitura** no projeto Supabase oficial
`iecgydonctmabiijadsf` via PostgREST (`GET /rest/v1/drivers` e `/rest/v1/lalamove_orders`),
em 2026-12-19. Nenhum telefone ou nome é reproduzido aqui.

## Resumo

| Base | Total | Telefone válido (E.164) | Sem telefone |
|---|---|---|---|
| `drivers` | 20 | 20 (100%) | 0 |
| `lalamove_orders` com motorista | 34 | 0 em `driver_phone` (0%) | 34 |
| `lalamove_orders` sem motorista | 16 | — | — |

- `drivers.phone`: os 20 registros começam com `+` e têm de 10 a 15 dígitos.
  `whatsapp_status` = `unknown` nos 20; `first_seen_at` entre 2026-03 e 2026-08-28.
- `lalamove_orders`: 50 pedidos, todos `source = painel`, criados em 2026-07 (8)
  e 2026-08 (42). Status: 37 `EXPIRED`, 8 `COMPLETED`, 5 `CANCELLED`.
  Os 34 com motorista (`driver_id` preenchido) têm `driver_phone` nulo.
- `lalamove_status_history`: 128 linhas; último evento em 2026-08-28.

## De onde vêm os telefones

A tabela `drivers` não tem coluna de origem, então não é possível separar registro a registro
qual caminho gravou o número. Os dois caminhos de escrita no código são:

1. **Webhook `DRIVER_ASSIGNED`** — `supabase/functions/lalamove-webhook/index.ts`:
   `normalizePhone(driverData.driverPhone)` (linha ~659), atualiza `drivers.phone` quando difere
   (~675) e grava também `lalamove_orders.driver_phone` (~732).
2. **Sync pela UAPI (`getDriver`)** — `supabase/functions/lalamove-api/index.ts`:
   `normalizePhone(driverData?.phone)` no upsert de `drivers` (~961) e em `order.driver_phone`
   (~989), nos dois fluxos de sincronização (sync ativo e sync do pedido).

As correções de código para `driver_phone` entraram em 2026-11-22 (webhook) e 2026-12-12
(UAPI). Os telefones de `drivers` já estavam 100% válidos antes disso — o que confirma que a
normalização do webhook funcionou para o cadastro do motorista.

## Conferência de pedidos novos em produção

**NÃO VERIFICADO.** O banco não tem nenhum pedido criado depois de 2026-08-28 (o último
`lalamove_status_history` é de 2026-08-28), ou seja, nenhum pedido é posterior às correções de
novembro/dezembro. Os 34 pedidos com motorista são anteriores ao fix e explicam o `driver_phone`
nulo; não há como confirmar pelos dados atuais que um pedido novo sai com o telefone do motorista.

Como fechar: no primeiro pedido real com `DRIVER_ASSIGNED` após o deploy, conferir
`lalamove_orders.driver_phone` e `drivers.phone` preenchidos em E.164.

## Como repetir

```sql
-- via PostgREST (somente leitura)
GET /rest/v1/drivers?select=phone,whatsapp_status,created_at&limit=1000
GET /rest/v1/lalamove_orders?select=status,source,driver_id,driver_phone,created_at&limit=1000
```

Critério de telefone válido: começa com `+` e tem 10 a 15 dígitos (`normalizePhone`).
