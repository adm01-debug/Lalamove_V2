# public.promo_corrida_do_loggi

> E284: uma linha por corrida pedida pelo Loggi. lalamove_order_id UNIQUE = o mesmo pedido nao atende duas corridas.

| propriedade | valor |
|---|---|
| tipo | table |
| owner | postgres |
| RLS habilitado | sim |
| RLS forçado (owner) | não |
| policies | 0 |
| realtime (publication) | não |
| replica identity | default |
| vem de extensão | não |
| usada por views | public.promo_corridas_a_vincular |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `loggi_corrida_id` | `text` | não |  |  |  |
| 2 | `lalamove_order_id` | `uuid` | sim |  |  |  |
| 3 | `loggi_coleta_id` | `text` | sim |  |  |  |
| 4 | `loggi_entrega_id` | `text` | sim |  |  |  |
| 5 | `champions_pedido_id` | `text` | sim |  |  |  |
| 6 | `tipo` | `text` | sim |  |  |  |
| 7 | `valor_maximo` | `numeric(12,2)` | sim |  |  |  |
| 8 | `pedida_em` | `timestamp with time zone` | não | `now()` |  |  |
| 9 | `pedida_pelo_evento` | `uuid` | sim |  |  |  |
| 10 | `criada_em` | `timestamp with time zone` | não | `now()` |  |  |
| 11 | `criada_por` | `text` | não | `'evento'::text` |  |  |
| 12 | `ultimo_erro` | `text` | sim |  |  |  |
| 13 | `atualizada_em` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| promo_corrida_do_loggi_chave | CHECK | `CHECK (loggi_corrida_id = btrim(loggi_corrida_id) AND length(loggi_corrida_id) >= 1 AND length(loggi_corrida_id) <= 200)` |  |  | sim |
| promo_corrida_do_loggi_lalamove_order_id_fkey | FOREIGN KEY | `FOREIGN KEY (lalamove_order_id) REFERENCES lalamove_orders(id) ON DELETE SET NULL` | SET NULL | NO ACTION | sim |
| promo_corrida_do_loggi_pkey | PRIMARY KEY | `PRIMARY KEY (loggi_corrida_id)` |  |  | sim |
| promo_corrida_do_loggi_tipo | CHECK | `CHECK (tipo IS NULL OR (tipo = ANY (ARRAY['coleta'::text, 'entrega'::text, 'devolucao'::text, 'transferencia'::text])))` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| promo_corrida_do_loggi_order_unico | btree | lalamove_order_id | sim | sim | `(lalamove_order_id IS NOT NULL)` | `CREATE UNIQUE INDEX promo_corrida_do_loggi_order_unico ON public.promo_corrida_do_loggi USING btree (lalamove_order_id) WHERE (lalamove_order_id IS NOT NULL)` |
| promo_corrida_do_loggi_pkey | btree | loggi_corrida_id | sim | sim |  | `CREATE UNIQUE INDEX promo_corrida_do_loggi_pkey ON public.promo_corrida_do_loggi USING btree (loggi_corrida_id)` |


## Policies (RLS)

> ⚠️ RLS habilitado **sem policies**: nenhum acesso via API (anon/authenticated).



## Triggers

_nenhum_


## Grants

| role | privilégios |
|---|---|
| service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
