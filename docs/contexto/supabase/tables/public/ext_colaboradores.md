# public.ext_colaboradores

> Espelho de Departamento_Pessoal_V3.colaboradores. Fonte unica: DP. Sem cpf, salario ou dados bancarios (LGPD).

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
| usada por views | public.vw_colaboradores |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | não |  |  |  |
| 2 | `nome` | `text` | não |  |  |  |
| 3 | `nome_social` | `text` | sim |  |  |  |
| 4 | `email` | `text` | sim |  |  |  |
| 5 | `telefone` | `text` | sim |  |  |  |
| 6 | `celular` | `text` | sim |  |  |  |
| 7 | `cargo` | `text` | sim |  |  |  |
| 8 | `departamento` | `text` | sim |  |  |  |
| 9 | `cbo` | `text` | sim |  |  |  |
| 10 | `data_admissao` | `date` | sim |  |  |  |
| 11 | `data_demissao` | `date` | sim |  |  |  |
| 12 | `status` | `text` | sim |  |  |  |
| 13 | `foto_url` | `text` | sim |  |  |  |
| 14 | `sincronizado_em` | `timestamp with time zone` | não | `now()` |  |  |
| 15 | `atualizado_origem` | `timestamp with time zone` | sim |  |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| ext_colaboradores_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| ext_colaboradores_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX ext_colaboradores_pkey ON public.ext_colaboradores USING btree (id)` |
| idx_ext_colaboradores_nome | btree |  | não | sim |  | `CREATE INDEX idx_ext_colaboradores_nome ON public.ext_colaboradores USING btree (lower(nome))` |
| idx_ext_colaboradores_status | btree | status | não | sim |  | `CREATE INDEX idx_ext_colaboradores_status ON public.ext_colaboradores USING btree (status)` |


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
