# public.ext_contatos

> Espelho de Singu_V2.contacts. Fonte unica: Singu.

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
| usada por views | public.vw_cadastros_externos |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | não |  |  |  |
| 2 | `empresa_id` | `uuid` | sim |  |  |  |
| 3 | `nome` | `text` | não |  |  |  |
| 4 | `cargo` | `text` | sim |  |  |  |
| 5 | `departamento` | `text` | sim |  |  |  |
| 6 | `email` | `text` | sim |  |  |  |
| 7 | `telefone` | `text` | sim |  |  |  |
| 8 | `whatsapp` | `text` | sim |  |  |  |
| 9 | `sincronizado_em` | `timestamp with time zone` | não | `now()` |  |  |
| 10 | `atualizado_origem` | `timestamp with time zone` | sim |  |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| ext_contatos_empresa_id_fkey | FOREIGN KEY | `FOREIGN KEY (empresa_id) REFERENCES ext_empresas(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| ext_contatos_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| ext_contatos_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX ext_contatos_pkey ON public.ext_contatos USING btree (id)` |
| idx_ext_contatos_empresa | btree | empresa_id | não | sim |  | `CREATE INDEX idx_ext_contatos_empresa ON public.ext_contatos USING btree (empresa_id)` |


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
