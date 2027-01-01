# public.alerts_sent

> Historico de notificacoes enviadas por canal com status, retry e erro.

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
| usada por views | public.alerts_sent_operator_view |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | não | `gen_random_uuid()` |  |  |
| 2 | `alert_id` | `uuid` | não |  |  |  |
| 3 | `channel` | `text` | não |  |  |  |
| 4 | `recipient` | `text` | não |  |  |  |
| 5 | `status` | `text` | não | `'pending'::text` |  |  |
| 6 | `sent_at` | `timestamp with time zone` | sim |  |  |  |
| 7 | `error_message` | `text` | sim |  |  |  |
| 8 | `metadata` | `jsonb` | sim | `'{}'::jsonb` |  |  |
| 9 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 10 | `delivered_at` | `timestamp with time zone` | sim |  |  |  |
| 11 | `retry_count` | `integer` | sim | `0` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| alerts_sent_alert_id_fkey | FOREIGN KEY | `FOREIGN KEY (alert_id) REFERENCES alerts(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| alerts_sent_channel_valid | CHECK | `CHECK (split_part(channel, ':'::text, 1) = ANY (ARRAY['whatsapp'::text, 'email'::text, 'slack'::text, 'sms'::text, 'zapp_grupo'::text, 'zapp_message'::text, 'n8n'::text, 'bitrix24'::text, 'none'::text]))` |  |  | sim |
| alerts_sent_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| alerts_sent_status_valid | CHECK | `CHECK (status = ANY (ARRAY['pending'::text, 'sent'::text, 'failed'::text]))` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| alerts_sent_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX alerts_sent_pkey ON public.alerts_sent USING btree (id)` |
| idx_alerts_sent_alert_id | btree | alert_id | não | sim |  | `CREATE INDEX idx_alerts_sent_alert_id ON public.alerts_sent USING btree (alert_id)` |
| idx_alerts_sent_channel_recent | btree | channel, sent_at | não | sim |  | `CREATE INDEX idx_alerts_sent_channel_recent ON public.alerts_sent USING btree (channel, sent_at DESC)` |
| idx_alerts_sent_failed_retry | btree | created_at | não | sim | `(status = 'failed'::text)` | `CREATE INDEX idx_alerts_sent_failed_retry ON public.alerts_sent USING btree (created_at) WHERE (status = 'failed'::text)` |
| idx_alerts_sent_recipient_sent_at | btree | recipient, sent_at | não | sim |  | `CREATE INDEX idx_alerts_sent_recipient_sent_at ON public.alerts_sent USING btree (recipient, sent_at DESC)` |


## Policies (RLS)

### `Admins can delete alerts sent`

| campo | valor |
|---|---|
| comando | DELETE |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `has_role(( SELECT auth.uid() AS uid), 'admin'::app_role)` |
| WITH CHECK |  |

### `Authorized roles can view alerts sent`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | public |
| USING | `(has_role(( SELECT auth.uid() AS uid), 'admin'::app_role) OR has_role(( SELECT auth.uid() AS uid), 'manager'::app_role) OR has_role(( SELECT auth.uid() AS uid), 'operator'::app_role))` |
| WITH CHECK |  |

### `Managers can update alerts sent`

| campo | valor |
|---|---|
| comando | UPDATE |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(has_role(( SELECT auth.uid() AS uid), 'admin'::app_role) OR has_role(( SELECT auth.uid() AS uid), 'manager'::app_role))` |
| WITH CHECK |  |

### `System can insert alerts sent`

| campo | valor |
|---|---|
| comando | INSERT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING |  |
| WITH CHECK | `(has_role(( SELECT auth.uid() AS uid), 'admin'::app_role) OR has_role(( SELECT auth.uid() AS uid), 'manager'::app_role) OR has_role(( SELECT auth.uid() AS uid), 'operator'::app_role))` |


## Triggers

_nenhum_


## Grants

| role | privilégios |
|---|---|
| authenticated | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
