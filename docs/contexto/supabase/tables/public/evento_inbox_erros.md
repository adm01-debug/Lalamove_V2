# public.evento_inbox_erros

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
| usada por views | public.evento_fila_motivos, public.evento_inbox_sem_tratador |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `evento_id` | `uuid` | não |  |  |  |
| 2 | `tipo` | `text` | não |  |  |  |
| 3 | `erro` | `text` | não |  |  |  |
| 4 | `tentativas` | `integer` | não | `1` |  |  |
| 5 | `primeiro_em` | `timestamp with time zone` | não | `now()` |  |  |
| 6 | `ultimo_em` | `timestamp with time zone` | não | `now()` |  |  |
| 7 | `resolvido_em` | `timestamp with time zone` | sim |  |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| evento_inbox_erros_evento_id_fkey | FOREIGN KEY | `FOREIGN KEY (evento_id) REFERENCES evento_inbox(evento_id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| evento_inbox_erros_pkey | PRIMARY KEY | `PRIMARY KEY (evento_id)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| evento_inbox_erros_abertos_idx | btree | ultimo_em | não | sim | `(resolvido_em IS NULL)` | `CREATE INDEX evento_inbox_erros_abertos_idx ON public.evento_inbox_erros USING btree (ultimo_em DESC) WHERE (resolvido_em IS NULL)` |
| evento_inbox_erros_pkey | btree | evento_id | sim | sim |  | `CREATE UNIQUE INDEX evento_inbox_erros_pkey ON public.evento_inbox_erros USING btree (evento_id)` |


## Policies (RLS)

> ⚠️ RLS habilitado **sem policies**: nenhum acesso via API (anon/authenticated).



## Triggers

_nenhum_


## Grants

| role | privilégios |
|---|---|
| service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
