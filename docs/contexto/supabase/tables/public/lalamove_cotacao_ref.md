# public.lalamove_cotacao_ref

> Dados da cotacao que a Lalamove nao devolve e que o pedido precisa (telefones E.164 e referencia do pedido no Promo Gifts). Gravada pelo F01 do n8n pela RPC lalamove_api_gravar_cotacao_ref.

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
| 1 | `quotation_id` | `text` | não |  |  |  |
| 2 | `pedido_referencia` | `text` | sim |  |  |  |
| 3 | `tel_coleta` | `text` | sim |  |  |  |
| 4 | `tel_entrega` | `text` | sim |  |  |  |
| 5 | `service_type` | `text` | sim |  |  |  |
| 6 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 7 | `updated_at` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| lalamove_cotacao_ref_pkey | PRIMARY KEY | `PRIMARY KEY (quotation_id)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| lalamove_cotacao_ref_pedido_idx | btree | pedido_referencia | não | sim |  | `CREATE INDEX lalamove_cotacao_ref_pedido_idx ON public.lalamove_cotacao_ref USING btree (pedido_referencia)` |
| lalamove_cotacao_ref_pkey | btree | quotation_id | sim | sim |  | `CREATE UNIQUE INDEX lalamove_cotacao_ref_pkey ON public.lalamove_cotacao_ref USING btree (quotation_id)` |


## Policies (RLS)

### `lalamove_cotacao_ref_leitura_autenticada`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `has_role(auth.uid(), 'viewer'::app_role)` |
| WITH CHECK |  |


## Triggers

_nenhum_


## Grants

| role | privilégios |
|---|---|
| service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
