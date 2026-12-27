# public.evento_inbox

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
| usada por views | public.evento_fila_motivos, public.evento_inbox_sem_tratador, public.evento_rota_entrada |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `evento_id` | `uuid` | não |  |  |  |
| 2 | `tipo` | `text` | não |  |  |  |
| 3 | `origem` | `text` | sim |  |  |  |
| 4 | `ocorrido_em` | `timestamp with time zone` | sim |  |  |  |
| 5 | `ids` | `jsonb` | não | `'{}'::jsonb` |  |  |
| 6 | `dados` | `jsonb` | não | `'{}'::jsonb` |  |  |
| 7 | `recebido_em` | `timestamp with time zone` | não | `now()` |  |  |
| 8 | `processado_em` | `timestamp with time zone` | sim |  |  |  |
| 9 | `motivo` | `text` | sim |  |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| evento_inbox_pkey | PRIMARY KEY | `PRIMARY KEY (evento_id)` |  |  | sim |


## Referenciada por (FKs de outras tabelas)

| tabela | constraint | colunas | on delete |
|---|---|---|---|
| public.evento_inbox_erros | evento_inbox_erros_evento_id_fkey | evento_id | CASCADE |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| evento_inbox_motivo_idx | btree | motivo, tipo, recebido_em | não | sim | `(motivo IS NOT NULL)` | `CREATE INDEX evento_inbox_motivo_idx ON public.evento_inbox USING btree (motivo, tipo, recebido_em) WHERE (motivo IS NOT NULL)` |
| evento_inbox_pkey | btree | evento_id | sim | sim |  | `CREATE UNIQUE INDEX evento_inbox_pkey ON public.evento_inbox USING btree (evento_id)` |
| evento_inbox_tipo_idx | btree | tipo, recebido_em | não | sim |  | `CREATE INDEX evento_inbox_tipo_idx ON public.evento_inbox USING btree (tipo, recebido_em)` |


## Policies (RLS)

> ⚠️ RLS habilitado **sem policies**: nenhum acesso via API (anon/authenticated).



## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
| trg_evento_inbox_processar | AFTER | INSERT | ROW | enabled | public.evento_inbox_ao_receber |


## Grants

| role | privilégios |
|---|---|
| service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
