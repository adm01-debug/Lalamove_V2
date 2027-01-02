# public.ext_cargos

> Espelho de Departamento_Pessoal_V3.cargos. Fonte unica: DP.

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
| 1 | `id` | `uuid` | não |  |  |  |
| 2 | `nome` | `text` | não |  |  |  |
| 3 | `cbo` | `text` | sim |  |  |  |
| 4 | `nivel` | `text` | sim |  |  |  |
| 5 | `ativo` | `boolean` | não | `true` |  |  |
| 6 | `sincronizado_em` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| ext_cargos_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| ext_cargos_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX ext_cargos_pkey ON public.ext_cargos USING btree (id)` |


## Policies (RLS)

### `Cadastros externos: administrador e gerente leem`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(( SELECT current_aal2() AS current_aal2) AND (has_role(( SELECT auth.uid() AS uid), 'admin'::app_role) OR has_role(( SELECT auth.uid() AS uid), 'manager'::app_role)))` |
| WITH CHECK |  |


## Triggers

_nenhum_


## Grants

| role | privilégios |
|---|---|
| authenticated | SELECT |
| service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
