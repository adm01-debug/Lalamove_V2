# public.lalamove_quotations

> Item 557 (AI-2.2): cotacao persistida com validade e stops. Nasce ao chamar a acao `quotation` e vence em `expires_at` (5 min na Lalamove).

| propriedade | valor |
|---|---|
| tipo | table |
| owner | postgres |
| RLS habilitado | sim |
| RLS forçado (owner) | não |
| policies | 1 |
| realtime (publication) | não |
| replica identity | default |
| vem de extensão | não |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | não | `gen_random_uuid()` |  |  |
| 2 | `quotation_id` | `text` | não |  |  |  |
| 3 | `service_type` | `text` | não |  |  |  |
| 4 | `status` | `text` | não | `'QUOTED'::text` |  | QUOTED = na tela; CONSUMED = virou pedido; EXPIRED = passou de expires_at sem uso. |
| 5 | `total_fee` | `numeric(12,2)` | sim |  |  |  |
| 6 | `currency` | `text` | não | `'BRL'::text` |  |  |
| 7 | `expires_at` | `timestamp with time zone` | não |  |  |  |
| 8 | `stops` | `jsonb` | não | `'[]'::jsonb` |  |  |
| 9 | `price_breakdown` | `jsonb` | sim |  |  |  |
| 10 | `distance` | `jsonb` | sim |  |  |  |
| 11 | `request_payload` | `jsonb` | sim |  |  |  |
| 12 | `order_id` | `uuid` | sim |  |  |  |
| 13 | `consumed_at` | `timestamp with time zone` | sim |  |  |  |
| 14 | `created_by` | `uuid` | sim |  |  |  |
| 15 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 16 | `updated_at` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| lalamove_quotations_created_by_fkey | FOREIGN KEY | `FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL` | SET NULL | NO ACTION | sim |
| lalamove_quotations_order_id_fkey | FOREIGN KEY | `FOREIGN KEY (order_id) REFERENCES lalamove_orders(id) ON DELETE SET NULL` | SET NULL | NO ACTION | sim |
| lalamove_quotations_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| lalamove_quotations_quotation_id_key | UNIQUE | `UNIQUE (quotation_id)` |  |  | sim |
| lalamove_quotations_status_check | CHECK | `CHECK (status = ANY (ARRAY['QUOTED'::text, 'CONSUMED'::text, 'EXPIRED'::text]))` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| idx_lalamove_quotations_expires_at | btree | expires_at | não | sim |  | `CREATE INDEX idx_lalamove_quotations_expires_at ON public.lalamove_quotations USING btree (expires_at DESC)` |
| idx_lalamove_quotations_status_created | btree | status, created_at | não | sim |  | `CREATE INDEX idx_lalamove_quotations_status_created ON public.lalamove_quotations USING btree (status, created_at DESC)` |
| lalamove_quotations_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX lalamove_quotations_pkey ON public.lalamove_quotations USING btree (id)` |
| lalamove_quotations_quotation_id_key | btree | quotation_id | sim | sim |  | `CREATE UNIQUE INDEX lalamove_quotations_quotation_id_key ON public.lalamove_quotations USING btree (quotation_id)` |


## Policies (RLS)

### `lalamove_quotations_select`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `((created_by = ( SELECT auth.uid() AS uid)) OR has_role(( SELECT auth.uid() AS uid), 'admin'::app_role) OR has_role(( SELECT auth.uid() AS uid), 'manager'::app_role))` |
| WITH CHECK |  |


## Triggers

_nenhum_


## Grants

| role | privilégios |
|---|---|
| authenticated | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
