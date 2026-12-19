# public.lalamove_uapi_write_queue

> B-EDGE-04: pedidos de escrita da UAPI que o gateway recusa ao servidor. Drenados por scripts/uapi-collector dentro da pagina autenticada.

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
| 1 | `id` | `bigint` | não | `nextval('lalamove_uapi_write_queue_id_seq'::regclass)` |  |  |
| 2 | `action` | `text` | não |  |  |  |
| 3 | `uapi_method` | `text` | não |  |  |  |
| 4 | `uapi_args` | `jsonb` | não | `'{}'::jsonb` |  |  |
| 5 | `status` | `text` | não | `'pendente'::text` |  |  |
| 6 | `attempts` | `smallint` | não | `0` |  |  |
| 7 | `result` | `jsonb` | sim |  |  |  |
| 8 | `error` | `text` | sim |  |  |  |
| 9 | `requested_by` | `uuid` | sim |  |  |  |
| 10 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 11 | `processed_at` | `timestamp with time zone` | sim |  |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| lalamove_uapi_write_queue_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| lalamove_uapi_write_queue_status_check | CHECK | `CHECK (status = ANY (ARRAY['pendente'::text, 'processando'::text, 'feito'::text, 'falhou'::text]))` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| lalamove_uapi_write_queue_pendentes_idx | btree | status, created_at | não | sim | `(status = ANY (ARRAY['pendente'::text, 'processando'::text]))` | `CREATE INDEX lalamove_uapi_write_queue_pendentes_idx ON public.lalamove_uapi_write_queue USING btree (status, created_at) WHERE (status = ANY (ARRAY['pendente'::text, 'processando'::text]))` |
| lalamove_uapi_write_queue_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX lalamove_uapi_write_queue_pkey ON public.lalamove_uapi_write_queue USING btree (id)` |


## Policies (RLS)

### `Operational roles can view uapi write queue`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | public |
| USING | `(has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'operator'::app_role) OR has_role(auth.uid(), 'viewer'::app_role))` |
| WITH CHECK |  |


## Triggers

_nenhum_


## Grants

| role | privilégios |
|---|---|
| authenticated | SELECT |
| service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
