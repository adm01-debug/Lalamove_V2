# 📖 Dicionário de Dados — Lalamove Intelligence

> **Fonte de verdade:** `supabase/migrations/*.sql` (`CREATE TYPE`, `CHECK`) e
> `src/integrations/supabase/types.ts` (tipos gerados do banco em produção).
> Este documento é a terceira parte: se divergir dos dois, **o código está certo e este
> arquivo está errado**. Toda migration que mudar enum ou CHECK corrige aqui no mesmo PR
> (regra do `AGENTS.md`).

## Escala do `risk_score` por tabela

| Tabela | Coluna | Escala | CHECK em produção |
|--------|--------|--------|-------------------|
| `drivers` | `risk_score` `numeric(3,1)` | `0` a `10` | `>= 0 AND <= 10` |
| `driver_approval_queue` | `risk_score` `numeric(3,1)` | `0` a `100` | `>= 0 AND <= 100` |
| `driver_evaluations` | `risk_score` `numeric` | `0` a `100` | `>= 0 AND <= 100` |

## Enums globais

### `driver_status`
`APPROVED`, `PENDING_APPROVAL`, `BLOCKED`, `WHITELIST`, `BLACKLIST`
— `supabase/migrations/20251224143803_….sql:26`.

### `order_status` (11 valores)
`PENDING`, `MATCHED`, `ON_GOING`, `PICKED_UP`, `COMPLETED`, `CANCELLED`, `REJECTED`, `EXPIRED`,
`QUOTED`, `ASSIGNING_DRIVER`, `DELIVERING`
— base em `supabase/migrations/20251224143803_….sql:6`; os 3 últimos em
`supabase/migrations/20261122120000_baseline_order_status_values.sql:17-19` (a API v3 escreve
`ASSIGNING_DRIVER`/`DELIVERING` e a cotação local usa `QUOTED`).
Conferido em produção: `enum_range(null::order_status)` devolve os 11 nessa ordem.

> **Escala de `risk_score`:** `drivers.risk_score` é `0-10` (CHECK em
> `20251224143803_….sql:87`), mas `driver_approval_queue` e `driver_evaluations` usam
> `0-100` (`20260712112936_….sql` e `20260712113111_….sql`). Converter entre as duas
> escalas é responsabilidade de quem compara — não são o mesmo número.

### `vehicle_type`
`MOTORCYCLE`, `CAR`, `VAN`, `TRUCK` — migration mesma, `:19`.
A Lalamove devolve também `MPV`, `UV_FIORINO`, `TRUCK330`, `TRUCK175`, que o front não declara.

### `alert_severity`
`INFO`, `WARNING`, `CRITICAL`.

### `alert_type` (24 valores)
`DRIVER_BLOCKED`, `ROUTE_DEVIATION`, `DRIVER_STOPPED`, `LATE_DELIVERY`, `APPROVAL_REQUIRED`,
`ORDER_CANCELLED`, `INTEGRATION_FAILURE`, `DRIVER_APPROACHING_PICKUP`, `DRIVER_ARRIVED_PICKUP`,
`DRIVER_APPROACHING_DELIVERY`, `DRIVER_ARRIVED_DELIVERY`, `ETA_DELAY`,
`SUPPLIER_DELAY_NOTICE`, `MISSING_POD`, `GEO_BUDGET_WARNING`, `DRIVER_ASSIGNED`,
`DRIVER_NO_CONFIRMATION`, `DRIVER_OPT_OUT`, `MESSAGING_BUDGET_WARNING`,
`MESSAGING_BUDGET_EXCEEDED`, `MESSAGING_FAILURE_RATE`, `MESSAGING_CALLBACK_STUCK`,
`MESSAGING_CHANNEL_DOWN`, `OPERATOR_ATTENTION` — `types.ts`, bloco `Enums.alert_type`.
Conferido em produção com `enum_range(null::alert_type)` (24 valores).
Não existem `RISK`, `DELAY`, `DEVIATION` nem `SECURITY`.

## Tabelas Principais

### `drivers` — 36 colunas
Cadastro e desempenho dos motoristas.
- `id`: UUID (PK)
- `lalamove_id`: ID do motorista na Lalamove (pode ser nulo)
- `name`: Nome do motorista
- **`risk_score`: `DECIMAL(3,1)`, escala `0` a `10`** — `5.0` é o padrão; `10` é risco máximo
  (`migration 20251224143803_….sql:87`; o `evaluate-driver` grava `10` no bloqueio —
  `supabase/functions/evaluate-driver/index.ts:627`).
  **Nesta tabela não é 0–100.** A escala muda por tabela: `driver_approval_queue.risk_score`
  e `driver_evaluations.risk_score` têm `CHECK (risk_score >= 0 AND risk_score <= 100)`
  (conferido nos constraints de produção). Antes de comparar score entre tabelas,
  converta: score de 0–10 multiplicado por 10.
- `risk_level`: faixa textual derivada do score
- `status`: enum `driver_status` (acima)
- `whitelisted` / `blacklisted`: flags booleanas independentes do `status`
- `success_rate`, `failure_rate`, `avg_delay_minutes`, `total_deliveries`, `rating`: métricas
- `vehicle_type`: enum `vehicle_type`; `vehicle_plate`
- `phone`, `preferred_channel`, `whatsapp_status`: contato e canal

### `lalamove_orders` — 72 colunas
Pedidos de entrega criados via API Lalamove.
- `id`: UUID (PK); `lalamove_id`: ID do pedido na Lalamove
- `status`: enum `order_status` (acima). O status bruto da Lalamove fica em `lalamove_status`
- `pickup_address`, `delivery_address` + `*_latitude` / `*_longitude` / `*_place_id`
- `total_cost`, `currency`, `priority_fee`; `distance_meters`, `duration_minutes`
- `driver_id`: FK para `drivers.id`; `driver_name`, `driver_phone`, `driver_plate` (cópia no pedido)
- `scheduled_at`, `estimated_delivery`, `actual_delivery`, `delay_minutes`
- `outcome`: enum `delivery_outcome`; `requires_pod`, `pod_received`

### `tracking_events` — 10 colunas, tabela particionada por mês
Log de alta volumetria com posições GPS.
- `id`, `created_at`, `latitude`, `longitude` (únicos obrigatórios)
- `order_id`, `driver_id`: UUIDs **sem FK declarada** (`Relationships: []` em `types.ts`) —
  a integridade é garantida na escrita, não pelo banco
- `speed`, `heading`, `event_type` (`string`, sem enum), `metadata`
- Partições: `tracking_events_default`, `tracking_events_y2026m05` … `_y2026m08`

### `alerts` — 15 colunas
Alertas gerados pelo screening e pelo rastreamento.
- `type`: enum `alert_type` (17 valores, acima)
- `severity`: enum `alert_severity`
- `is_dismissed`, `is_read`: estado de leitura
- `acknowledged_at`, `acknowledged_by`, `escalated_at`, `escalation_level`: tratativa
- `order_id`, `driver_id`: vínculo com o pedido/motorista; `metadata`
