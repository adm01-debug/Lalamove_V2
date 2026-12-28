# public.pedido_telefones_digitados

> Todo telefone digitado em pedido ou parada, na ordem em que foi informado. So acrescenta: ver 20270110009500.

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
| 1 | `id` | `bigint` | não |  | a |  |
| 2 | `order_id` | `uuid` | não |  |  |  |
| 3 | `papel` | `text` | não |  |  |  |
| 4 | `stop_index` | `integer` | sim |  |  |  |
| 5 | `nome` | `text` | sim |  |  |  |
| 6 | `telefone` | `text` | não |  |  |  |
| 7 | `origem` | `text` | não | `'digitado'::text` |  |  |
| 8 | `informado_por` | `uuid` | sim |  |  |  |
| 9 | `informado_em` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| pedido_telefones_digitados_check | CHECK | `CHECK ((papel = 'parada'::text) = (stop_index IS NOT NULL))` |  |  | sim |
| pedido_telefones_digitados_order_id_fkey | FOREIGN KEY | `FOREIGN KEY (order_id) REFERENCES lalamove_orders(id) ON DELETE RESTRICT` | RESTRICT | NO ACTION | sim |
| pedido_telefones_digitados_origem_check | CHECK | `CHECK (origem = 'digitado'::text)` |  |  | sim |
| pedido_telefones_digitados_papel_check | CHECK | `CHECK (papel = ANY (ARRAY['coleta'::text, 'entrega'::text, 'parada'::text]))` |  |  | sim |
| pedido_telefones_digitados_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| pedido_telefones_digitados_telefone_check | CHECK | `CHECK (btrim(telefone) <> ''::text)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| pedido_telefones_digitados_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX pedido_telefones_digitados_pkey ON public.pedido_telefones_digitados USING btree (id)` |
| pedido_telefones_digitados_por_pedido | btree | order_id, papel, stop_index, id | não | sim |  | `CREATE INDEX pedido_telefones_digitados_por_pedido ON public.pedido_telefones_digitados USING btree (order_id, papel, stop_index, id DESC)` |


## Policies (RLS)

### `Telefones digitados: administrador e gerente leem`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(( SELECT current_aal2() AS current_aal2) AND (has_role(( SELECT auth.uid() AS uid), 'admin'::app_role) OR has_role(( SELECT auth.uid() AS uid), 'manager'::app_role)))` |
| WITH CHECK |  |


## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
| so_acrescenta | BEFORE | DELETE OR UPDATE | ROW | enabled | public.pedido_telefones_digitados_so_acrescenta |
| so_acrescenta_truncate | BEFORE | TRUNCATE | STATEMENT | enabled | public.pedido_telefones_digitados_so_acrescenta |


## Grants

| role | privilégios |
|---|---|
| authenticated | SELECT |
| service_role | SELECT |
