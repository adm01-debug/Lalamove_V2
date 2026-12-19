# public.ext_transportadoras

> Espelho de Singu_V2.carriers. Fonte unica: Singu.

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
| 1 | `empresa_id` | `uuid` | não |  |  |  |
| 2 | `tipo_transporte` | `text` | sim |  |  |  |
| 3 | `tipo_frete` | `text` | sim |  |  |  |
| 4 | `estados_atendidos` | `text[]` | sim |  |  |  |
| 5 | `cidades_atendidas` | `text[]` | sim |  |  |  |
| 6 | `transportadora_validada` | `boolean` | sim |  |  |  |
| 7 | `tabela_frete` | `jsonb` | sim |  |  |  |
| 8 | `sincronizado_em` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| ext_transportadoras_empresa_id_fkey | FOREIGN KEY | `FOREIGN KEY (empresa_id) REFERENCES ext_empresas(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| ext_transportadoras_pkey | PRIMARY KEY | `PRIMARY KEY (empresa_id)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| ext_transportadoras_pkey | btree | empresa_id | sim | sim |  | `CREATE UNIQUE INDEX ext_transportadoras_pkey ON public.ext_transportadoras USING btree (empresa_id)` |


## Policies (RLS)

### `Transportadoras externas: leitura autenticada`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `true` |
| WITH CHECK |  |


## Triggers

_nenhum_


## Grants

| role | privilégios |
|---|---|
| authenticated | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
