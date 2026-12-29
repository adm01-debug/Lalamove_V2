# P-09 · Validacao de transicoes de status ausente no schema

**Status:** RESOLVIDO — enum completo e guarda de transicao existem no repo (conferido em 2026-12-19, item 824)
**Origem:** o glossário/lacunas gerado na branch `contexto` (secao lacunas)

> **Conferido no repo (2026-12-19, item 824):**
>
> - **Enum `order_status` tem 11 valores, nao 8.** Nasceu com 8 (`20251224143803_3b1f0374-1b95-4fba-a31b-f44a9fd14494.sql:6-15`: PENDING, MATCHED, ON_GOING, PICKED_UP, COMPLETED, CANCELLED, REJECTED, EXPIRED) e `20261122120000_baseline_order_status_values.sql:16-18` adicionou `QUOTED`, `ASSIGNING_DRIVER` e `DELIVERING` — os mesmos 11 que o front declara em `src/types/lalamove.ts:45`.
> - **A guarda de transicao existe no banco.** `20261231190000_recupera_migrations_orfas.sql:72-124` cria a funcao `guard_lalamove_order_status_transition()` e o trigger `trg_guard_order_status_transition` (`BEFORE UPDATE OF status ON public.lalamove_orders`): bloqueia sobrescrita de estado final (COMPLETED/CANCELLED/REJECTED/EXPIRED) e regressao (ex.: PICKED_UP -> ON_GOING, COMPLETED -> PENDING) com `check_violation`. Cancelamento a partir de estado vivo continua permitido de proposito.
> - `drivers.status` (`driver_status`) e `driver_approval_queue.status` (`approval_status`) sao enums; colunas text sem CHECK restantes estao sem uso.
>
> Nada pendente nesta frente.

## Problema
Vários status têm valores conhecidos mas NENHUM mapa de transições (CHECK/enum) no banco. Exemplos:
- lalamove_orders.status (PENDING, MATCHED, ON_GOING, PICKED_UP, COMPLETED, CANCELLED, REJECTED, EXPIRED) — sem transição declarada.
- lalamove_orders.internal_status, lalamove_stops.pod_status, active_tracking.tracking_status, job_queue.status, driver_approval_queue.status e mais (lista completa no doc gerado, ~20 colunas).

## Impacto no negócio
- Sem CHECK, estados inválidos entram; relatórios e regras de negócio podem ler valores impossíveis (ex.: COMPLETED -> PENDING).
- Onde fica a regra? O código define as transições hoje — docs/contexto não encontrou mapa.

## Ação
- Para cada status crítico (lalamove_orders primeiro), documentar o mapa de transições (manual/ ou CODE) e, se o dono aprovar, adicionar CHECK constraint em migration aditiva (regra 8: DDL).
- Cuidado: adicionar CHECK pode quebrar INSERTs legados — validar distribuição de valores antes (P-05).
