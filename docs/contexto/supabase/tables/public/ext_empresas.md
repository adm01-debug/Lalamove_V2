# public.ext_empresas

> Espelho de Singu_V2.companies. Fonte unica: Singu. Escrita apenas pela rotina de sincronizacao.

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
| 2 | `nome` | `text` | não |  |  |  |
| 3 | `razao_social` | `text` | sim |  |  |  |
| 4 | `nome_fantasia` | `text` | sim |  |  |  |
| 5 | `cnpj` | `text` | sim |  |  |  |
| 6 | `website` | `text` | sim |  |  |  |
| 7 | `ramo_atividade` | `text` | sim |  |  |  |
| 8 | `status` | `text` | sim |  |  |  |
| 9 | `is_customer` | `boolean` | não | `false` |  |  |
| 10 | `is_supplier` | `boolean` | não | `false` |  |  |
| 11 | `is_carrier` | `boolean` | não | `false` |  |  |
| 12 | `sincronizado_em` | `timestamp with time zone` | não | `now()` |  |  |
| 13 | `atualizado_origem` | `timestamp with time zone` | sim |  |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| ext_empresas_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |


## Referenciada por (FKs de outras tabelas)

| tabela | constraint | colunas | on delete |
|---|---|---|---|
| public.ext_contatos | ext_contatos_empresa_id_fkey | empresa_id | CASCADE |
| public.ext_fornecedores | ext_fornecedores_empresa_id_fkey | empresa_id | CASCADE |
| public.ext_transportadoras | ext_transportadoras_empresa_id_fkey | empresa_id | CASCADE |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| ext_empresas_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX ext_empresas_pkey ON public.ext_empresas USING btree (id)` |
| idx_ext_empresas_nome | btree | nome | não | sim |  | `CREATE INDEX idx_ext_empresas_nome ON public.ext_empresas USING btree (nome)` |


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
