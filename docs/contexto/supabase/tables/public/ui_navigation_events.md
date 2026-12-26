# public.ui_navigation_events

> Eventos de navegacao do app (etapas 166/167). Escrita: RPC registrar_eventos_navegacao. Leitura: admin.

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
| 1 | `id` | `bigint` | não | `nextval('ui_navigation_events_id_seq'::regclass)` |  |  |
| 2 | `user_id` | `uuid` | não | `auth.uid()` |  |  |
| 3 | `session_id` | `text` | sim |  |  |  |
| 4 | `event` | `text` | não |  |  |  |
| 5 | `from_path` | `text` | sim |  |  |  |
| 6 | `to_path` | `text` | sim |  |  |  |
| 7 | `via` | `text` | sim |  |  |  |
| 8 | `variante` | `text` | sim |  |  |  |
| 9 | `task_id` | `text` | sim |  |  |  |
| 10 | `duration_ms` | `integer` | sim |  |  |  |
| 11 | `viewport` | `text` | sim |  |  |  |
| 12 | `click_grid` | `text` | sim |  |  |  |
| 13 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| ui_navigation_events_click_grid_check | CHECK | `CHECK (click_grid IS NULL OR click_grid ~ '^([0-9]\|1[0-9]),([0-9]\|1[0-9])$'::text)` |  |  | sim |
| ui_navigation_events_duration_ms_check | CHECK | `CHECK (duration_ms IS NULL OR duration_ms >= 0)` |  |  | sim |
| ui_navigation_events_event_check | CHECK | `CHECK (event = ANY (ARRAY['route_change'::text, 'back_click'::text, 'browser_back'::text, 'overlay_open'::text, 'overlay_close'::text, 'wizard_step'::text, 'wizard_abandon'::text, 'guard_blocked'::text, 'dead_end'::text, 'rage_click'::text, 'task_start'::text, 'task_end'::text, 'click_grid'::text, 'fab_click'::text]))` |  |  | sim |
| ui_navigation_events_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| ui_navigation_events_variante_check | CHECK | `CHECK (variante IS NULL OR char_length(variante) <= 80)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| idx_ui_navigation_events_created | btree | created_at | não | sim |  | `CREATE INDEX idx_ui_navigation_events_created ON public.ui_navigation_events USING btree (created_at DESC)` |
| idx_ui_navigation_events_event_created | btree | event, created_at | não | sim |  | `CREATE INDEX idx_ui_navigation_events_event_created ON public.ui_navigation_events USING btree (event, created_at DESC)` |
| ui_navigation_events_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX ui_navigation_events_pkey ON public.ui_navigation_events USING btree (id)` |


## Policies (RLS)

### `Navegacao: leitura para admin`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `has_role(auth.uid(), 'admin'::app_role)` |
| WITH CHECK |  |


## Triggers

_nenhum_


## Grants

| role | privilégios |
|---|---|
| authenticated | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
