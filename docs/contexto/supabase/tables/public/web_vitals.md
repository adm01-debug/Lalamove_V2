# public.web_vitals

> Web Vitals enviados pelo navegador em producao (edge web-vitals). Leitura: manager/admin.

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
| 1 | `id` | `bigint` | não | `nextval('web_vitals_id_seq'::regclass)` |  |  |
| 2 | `metric` | `text` | não |  |  |  |
| 3 | `value` | `double precision` | não |  |  |  |
| 4 | `rating` | `text` | não |  |  |  |
| 5 | `metric_id` | `text` | sim |  |  |  |
| 6 | `delta` | `double precision` | sim |  |  |  |
| 7 | `navigation_type` | `text` | sim |  |  |  |
| 8 | `page` | `text` | não |  |  |  |
| 9 | `connection` | `text` | sim |  |  |  |
| 10 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| web_vitals_metric_check | CHECK | `CHECK (metric = ANY (ARRAY['LCP'::text, 'INP'::text, 'CLS'::text, 'FCP'::text, 'TTFB'::text]))` |  |  | sim |
| web_vitals_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |
| web_vitals_rating_check | CHECK | `CHECK (rating = ANY (ARRAY['good'::text, 'needs-improvement'::text, 'poor'::text]))` |  |  | sim |
| web_vitals_value_check | CHECK | `CHECK (value >= 0::double precision)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| idx_web_vitals_created | btree | created_at | não | sim |  | `CREATE INDEX idx_web_vitals_created ON public.web_vitals USING btree (created_at DESC)` |
| idx_web_vitals_metric_created | btree | metric, created_at | não | sim |  | `CREATE INDEX idx_web_vitals_metric_created ON public.web_vitals USING btree (metric, created_at DESC)` |
| web_vitals_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX web_vitals_pkey ON public.web_vitals USING btree (id)` |


## Policies (RLS)

### `Web vitals: leitura para gestao`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(has_role(( SELECT auth.uid() AS uid), 'admin'::app_role) OR has_role(( SELECT auth.uid() AS uid), 'manager'::app_role))` |
| WITH CHECK |  |


## Triggers

_nenhum_


## Grants

| role | privilégios |
|---|---|
| authenticated | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
