# public.contratos_produzidos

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


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `tipo` | `text` | não |  |  |  |
| 2 | `versao` | `integer` | não | `1` |  |  |
| 3 | `dono` | `text` | não |  |  |  |
| 4 | `chave_negocio` | `text` | sim |  |  |  |
| 5 | `criado_em` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| contratos_produzidos_pkey | PRIMARY KEY | `PRIMARY KEY (tipo)` |  |  | sim |
| contratos_produzidos_tipo_check | CHECK | `CHECK (tipo ~ '^[a-z0-9_]+(\.[a-z0-9_]+)+$'::text)` |  |  | sim |
| contratos_produzidos_versao_check | CHECK | `CHECK (versao >= 1)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| contratos_produzidos_pkey | btree | tipo | sim | sim |  | `CREATE UNIQUE INDEX contratos_produzidos_pkey ON public.contratos_produzidos USING btree (tipo)` |


## Policies (RLS)

> ⚠️ RLS habilitado **sem policies**: nenhum acesso via API (anon/authenticated).



## Triggers

_nenhum_


## Grants

| role | privilégios |
|---|---|
| service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
