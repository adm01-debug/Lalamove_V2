# public.bitrix24_activities

> Atividades/timeline sincronizadas com o CRM Bitrix24.

| propriedade | valor |
|---|---|
| tipo | table |
| owner | postgres |
| RLS habilitado | sim |
| RLS forçado (owner) | não |
| policies | 4 |
| realtime (publication) | não |
| replica identity | default |
| vem de extensão | não |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | não | `gen_random_uuid()` |  |  |
| 2 | `order_id` | `uuid` | sim |  |  |  |
| 3 | `deal_id` | `integer` | sim |  |  |  |
| 4 | `activity_id` | `integer` | não |  |  |  |
| 5 | `activity_type` | `text` | não |  |  |  |
| 6 | `subject` | `text` | não |  |  |  |
| 7 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 8 | `spa_id` | `integer` | sim |  |  | Id do item no SPA 1690 (mesmo valor de bitrix24_spa_sync.spa_id). Usado quando a atividade pertence ao card do funil 730 e nao a um deal. |
| 9 | `notification_message_id` | `uuid` | sim |  |  | Linha de notification_messages que originou a atividade. Chave de idempotencia: uma mensagem, no maximo uma atividade. |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| bitrix24_activities_card_requerido | CHECK | `CHECK (deal_id IS NOT NULL OR spa_id IS NOT NULL)` |  |  | sim |
| bitrix24_activities_notification_message_id_fkey | FOREIGN KEY | `FOREIGN KEY (notification_message_id) REFERENCES notification_messages(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| bitrix24_activities_order_id_fkey | FOREIGN KEY | `FOREIGN KEY (order_id) REFERENCES lalamove_orders(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| bitrix24_activities_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| bitrix24_activities_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX bitrix24_activities_pkey ON public.bitrix24_activities USING btree (id)` |
| idx_bitrix24_activities_order_id | btree | order_id | não | sim |  | `CREATE INDEX idx_bitrix24_activities_order_id ON public.bitrix24_activities USING btree (order_id)` |
| idx_bitrix24_activities_spa | btree | spa_id | não | sim | `(spa_id IS NOT NULL)` | `CREATE INDEX idx_bitrix24_activities_spa ON public.bitrix24_activities USING btree (spa_id) WHERE (spa_id IS NOT NULL)` |
| uq_bitrix24_activities_notification | btree | notification_message_id | sim | sim | `(notification_message_id IS NOT NULL)` | `CREATE UNIQUE INDEX uq_bitrix24_activities_notification ON public.bitrix24_activities USING btree (notification_message_id) WHERE (notification_message_id IS NOT NULL)` |


## Policies (RLS)

### `Admins can delete activities`

| campo | valor |
|---|---|
| comando | DELETE |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `has_role(( SELECT auth.uid() AS uid), 'admin'::app_role)` |
| WITH CHECK |  |

### `Authorized roles can view activities`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | public |
| USING | `(has_role(( SELECT auth.uid() AS uid), 'admin'::app_role) OR has_role(( SELECT auth.uid() AS uid), 'manager'::app_role))` |
| WITH CHECK |  |

### `Managers can insert activities`

| campo | valor |
|---|---|
| comando | INSERT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING |  |
| WITH CHECK | `(has_role(( SELECT auth.uid() AS uid), 'admin'::app_role) OR has_role(( SELECT auth.uid() AS uid), 'manager'::app_role))` |

### `Managers can update activities`

| campo | valor |
|---|---|
| comando | UPDATE |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(has_role(( SELECT auth.uid() AS uid), 'admin'::app_role) OR has_role(( SELECT auth.uid() AS uid), 'manager'::app_role))` |
| WITH CHECK |  |


## Triggers

_nenhum_


## Grants

| role | privilégios |
|---|---|
| authenticated | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
