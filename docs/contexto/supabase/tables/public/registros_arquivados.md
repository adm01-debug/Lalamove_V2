# public.registros_arquivados

> E167: copia integral do que as telas tiraram de uso. So cresce: nao apague.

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
| 2 | `tabela` | `text` | não |  |  |  |
| 3 | `chave` | `text` | não |  |  |  |
| 4 | `registro` | `jsonb` | não |  |  |  |
| 5 | `arquivado_por` | `uuid` | sim |  |  |  |
| 6 | `arquivado_em` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| registros_arquivados_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| registros_arquivados_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX registros_arquivados_pkey ON public.registros_arquivados USING btree (id)` |


## Policies (RLS)

### `service role le o arquivo`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | service_role |
| USING | `true` |
| WITH CHECK |  |


## Triggers

_nenhum_


## Grants

| role | privilégios |
|---|---|
| service_role | SELECT |
