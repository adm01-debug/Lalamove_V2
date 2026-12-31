-- Setup de `telefone_e_visoes_de_operador.test.sql`: o que o 00_stubs.sql nao tem e as migrations de
-- telefone/visoes de operador usam (visoes, `has_role`, `auth.role()`, `auth.uid()`, tabelas de configuracao
-- e o aviso que o PostgREST manda junto da conexao). Nao e o schema real: e so o minimo para as migrations
-- rodarem e para a conferencia delas poder medir.
ALTER TABLE public.lalamove_stops ADD COLUMN IF NOT EXISTS remarks text, ADD COLUMN IF NOT EXISTS completed_at timestamptz;
-- A 20270110025000 recria `drivers_safe_view` e `orders_operator_view` com todas as colunas reais (o
-- stub de `drivers` so tem `id`). Aqui entra o minimo da base de stubs para a visao compilar; o resto
-- das colunas do stub e mantido e so o que falta e adicionado.
ALTER TABLE public.drivers
  ADD COLUMN IF NOT EXISTS lalamove_id text, ADD COLUMN IF NOT EXISTS name text,
  ADD COLUMN IF NOT EXISTS phone text, ADD COLUMN IF NOT EXISTS photo_url text,
  ADD COLUMN IF NOT EXISTS vehicle_type text, ADD COLUMN IF NOT EXISTS vehicle_plate text,
  ADD COLUMN IF NOT EXISTS risk_score numeric, ADD COLUMN IF NOT EXISTS status text,
  ADD COLUMN IF NOT EXISTS total_deliveries integer, ADD COLUMN IF NOT EXISTS completed_deliveries integer,
  ADD COLUMN IF NOT EXISTS failed_deliveries integer, ADD COLUMN IF NOT EXISTS cancelled_deliveries integer,
  ADD COLUMN IF NOT EXISTS success_rate numeric, ADD COLUMN IF NOT EXISTS failure_rate numeric,
  ADD COLUMN IF NOT EXISTS avg_delay_minutes numeric, ADD COLUMN IF NOT EXISTS rating numeric,
  ADD COLUMN IF NOT EXISTS last_active_at timestamptz, ADD COLUMN IF NOT EXISTS last_delivery_at timestamptz,
  ADD COLUMN IF NOT EXISTS last_evaluated_at timestamptz, ADD COLUMN IF NOT EXISTS first_seen_at timestamptz,
  ADD COLUMN IF NOT EXISTS external_rating numeric, ADD COLUMN IF NOT EXISTS external_success_rate numeric,
  ADD COLUMN IF NOT EXISTS external_total_deliveries integer, ADD COLUMN IF NOT EXISTS risk_reasons jsonb,
  ADD COLUMN IF NOT EXISTS risk_level text, ADD COLUMN IF NOT EXISTS whitelisted boolean,
  ADD COLUMN IF NOT EXISTS blacklisted boolean, ADD COLUMN IF NOT EXISTS blacklist_reason text,
  ADD COLUMN IF NOT EXISTS notes text, ADD COLUMN IF NOT EXISTS created_at timestamptz, ADD COLUMN IF NOT EXISTS updated_at timestamptz;
ALTER TABLE public.lalamove_orders
  ADD COLUMN IF NOT EXISTS is_urgent boolean, ADD COLUMN IF NOT EXISTS outcome text,
  ADD COLUMN IF NOT EXISTS delay_minutes integer, ADD COLUMN IF NOT EXISTS duration_minutes integer,
  ADD COLUMN IF NOT EXISTS distance_meters integer, ADD COLUMN IF NOT EXISTS tags text[],
  ADD COLUMN IF NOT EXISTS department text, ADD COLUMN IF NOT EXISTS cost_center text,
  ADD COLUMN IF NOT EXISTS internal_status text, ADD COLUMN IF NOT EXISTS internal_order_id text,
  ADD COLUMN IF NOT EXISTS internal_notes text, ADD COLUMN IF NOT EXISTS custom_rating numeric,
  ADD COLUMN IF NOT EXISTS quotation_id text, ADD COLUMN IF NOT EXISTS currency text,
  ADD COLUMN IF NOT EXISTS vehicle_type text, ADD COLUMN IF NOT EXISTS customer_name text,
  ADD COLUMN IF NOT EXISTS customer_phone text, ADD COLUMN IF NOT EXISTS total_cost numeric,
  ADD COLUMN IF NOT EXISTS estimated_delivery timestamptz, ADD COLUMN IF NOT EXISTS actual_delivery timestamptz,
  ADD COLUMN IF NOT EXISTS driver_id uuid, ADD COLUMN IF NOT EXISTS metadata jsonb,
  ADD COLUMN IF NOT EXISTS created_at timestamptz, ADD COLUMN IF NOT EXISTS updated_at timestamptz,
  -- Existem em producao (20261122120100 e 20261122130100) e a 025000 as le da tabela.
  ADD COLUMN IF NOT EXISTS driver_phone text, ADD COLUMN IF NOT EXISTS pickup_contact_phone text;
-- Copia de supabase/tests/05_policies_rls.sql (o run.sh regenera aquele arquivo das migrations; este setup
-- roda sozinho, antes dele): SECURITY DEFINER, `auth.uid() = _user_id` e vigencia. Sem isso a policy nao
-- avalia como na producao — nem `permission denied for user_roles`, nem update do operador passando.
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $f$
  SELECT EXISTS (SELECT 1 FROM public.user_roles
                  WHERE user_id = _user_id AND role = _role AND is_active = true
                    AND (expires_at IS NULL OR expires_at > now()) AND auth.uid() = _user_id) $f$;
CREATE TABLE IF NOT EXISTS public.lalamove_uapi_snapshot(id uuid primary key default gen_random_uuid(), payload jsonb, expires_at timestamptz);
CREATE POLICY "equipe le snapshot uapi" ON public.lalamove_uapi_snapshot FOR SELECT TO authenticated USING (true);
CREATE TABLE IF NOT EXISTS public.alert_configurations(id uuid primary key default gen_random_uuid());
-- Tabela real: a tela grava com `.select('id')` e guarda o resto em `config` (jsonb). A escrita depende de
-- GRANT de coluna + policy por papel (20270109090000, MFA) — o que a base de stubs nao tinha.
ALTER TABLE public.alert_configurations
  ADD COLUMN IF NOT EXISTS created_by uuid, ADD COLUMN IF NOT EXISTS alert_type text,
  ADD COLUMN IF NOT EXISTS channel text, ADD COLUMN IF NOT EXISTS name text,
  ADD COLUMN IF NOT EXISTS config jsonb, ADD COLUMN IF NOT EXISTS is_active boolean default true,
  ADD COLUMN IF NOT EXISTS created_at timestamptz default now(), ADD COLUMN IF NOT EXISTS updated_at timestamptz default now();
GRANT INSERT, UPDATE, DELETE ON public.alert_configurations TO authenticated;
CREATE OR REPLACE FUNCTION public.current_aal2() RETURNS boolean LANGUAGE sql STABLE AS $f$
  SELECT coalesce((auth.jwt() ->> 'aal') = 'aal2', false) $f$;
CREATE POLICY "Managers can insert alert configs" ON public.alert_configurations FOR INSERT TO authenticated
  WITH CHECK ((public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')) AND public.current_aal2());
-- `INSERT ... RETURNING id` / `DELETE ... RETURNING id` (o `.select('id')` do PostgREST) exigem SELECT da
-- coluna devolvida, e a policy de leitura e por papel (20260306010037) — sem ela a escrita da tela falha.
CREATE POLICY "Admins managers can view alert configs" ON public.alert_configurations FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager'));
CREATE POLICY "Managers can update alert configs" ON public.alert_configurations FOR UPDATE TO authenticated
  USING ((public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')) AND public.current_aal2());
CREATE POLICY "Admins can delete alert configs" ON public.alert_configurations FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));
CREATE TABLE IF NOT EXISTS public.webhook_events(id uuid primary key default gen_random_uuid());
CREATE OR REPLACE FUNCTION public.mascarar_telefones(p_texto text) RETURNS text LANGUAGE sql IMMUTABLE AS $f$
  SELECT regexp_replace(coalesce(p_texto, ''), '(\d{2})\d{4,5}(\d{4})', '\1*****\2', 'g') $f$;
-- `alerts_sent` real: o 00_stubs.sql cria so `id`, e a visao le as demais colunas.
ALTER TABLE public.alerts_sent
  ADD COLUMN IF NOT EXISTS alert_id uuid, ADD COLUMN IF NOT EXISTS channel text,
  ADD COLUMN IF NOT EXISTS recipient text, ADD COLUMN IF NOT EXISTS status text,
  ADD COLUMN IF NOT EXISTS sent_at timestamptz, ADD COLUMN IF NOT EXISTS error_message text,
  ADD COLUMN IF NOT EXISTS metadata jsonb, ADD COLUMN IF NOT EXISTS created_at timestamptz default now(),
  ADD COLUMN IF NOT EXISTS delivered_at timestamptz, ADD COLUMN IF NOT EXISTS retry_count integer default 0;
GRANT SELECT ON public.alerts_sent TO authenticated;
CREATE TABLE IF NOT EXISTS public.lalamove_order_replacements(id uuid primary key default gen_random_uuid(), raw_payload text);
-- O 00_stubs.sql deixa so o superusuario lendo; aqui a base fica como a producao de antes: tabela de
-- configuracao legivel por qualquer logado (o que as migrations vao corrigir), evento e troca de pedido
-- tambem por visitante.
DO $f$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_proc WHERE pronamespace = 'auth'::regnamespace AND proname = 'role') THEN
    EXECUTE 'DROP FUNCTION auth.role()';
  END IF;
END
$f$;
-- O que o PostgREST manda junto da conexao (role e sub). Sem isso o `auth.role()` do stub devolve NULL
-- e a policy antiga de evento de localizacao deixa de valer, o que nao acontece em producao.
SELECT set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-0000-0000-000000000001","aal":"aal2"}', false);
CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $f$
  SELECT coalesce(nullif(current_setting('request.jwt.claim.role', true), ''), 'authenticated') $f$;
CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $f$
  SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $f$;
-- Como na producao (o schema auth la e legivel por authenticated): sem isso a policy que chama
-- auth.uid() estoura `permission denied for schema auth` e a escrita inteira falha.
GRANT USAGE ON SCHEMA auth TO authenticated, anon;
-- Visao provisoria, so para as migrations do pacote rodarem neste banco: a 025000 faz CREATE OR REPLACE e
-- nao aceita nome nem ordem de coluna diferente da visao real, que aqui e a da producao (20260315204037).
CREATE VIEW public.drivers_safe_view AS
 SELECT d.id, d.name, d.vehicle_type, d.status, d.rating, d.risk_score, d.risk_level,
        d.total_deliveries, d.completed_deliveries, d.failed_deliveries, d.cancelled_deliveries,
        d.success_rate, d.failure_rate, d.avg_delay_minutes, d.lalamove_id, d.vehicle_plate, d.photo_url,
        d.blacklisted, d.blacklist_reason, d.whitelisted, d.notes, d.last_active_at, d.last_delivery_at,
        d.last_evaluated_at, d.first_seen_at, d.external_rating, d.external_success_rate,
        d.external_total_deliveries, d.risk_reasons, d.created_at, d.updated_at,
        '***RESTRITO***'::text AS phone
   FROM public.drivers d
  WHERE public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')
     OR public.has_role(auth.uid(), 'operator') OR public.has_role(auth.uid(), 'viewer');
CREATE OR REPLACE VIEW public.lalamove_stops_operator_view AS
 SELECT s.id, s.order_id, s.stop_index, CASE
          WHEN public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') THEN s.contact_phone
          ELSE CASE WHEN s.contact_phone IS NULL THEN NULL ELSE '***RESTRITO***' END END AS contact_phone
   FROM public.lalamove_stops s;
CREATE OR REPLACE VIEW public.orders_safe_view AS
 SELECT o.* FROM public.lalamove_orders o
  WHERE public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')
     OR public.has_role(auth.uid(), 'operator') OR public.has_role(auth.uid(), 'viewer');
-- Visao provisoria na ordem da real (20261221150000): a 025000 faz CREATE OR REPLACE e exige os mesmos
-- nomes, na mesma ordem. As colunas de coordenada do stub entram como NULL para manter a ordem.
CREATE VIEW public.orders_operator_view AS
 SELECT o.id, o.lalamove_id, o.status, o.pickup_address, o.delivery_address, o.customer_phone, o.customer_name,
        o.vehicle_type, o.total_cost, o.currency, o.scheduled_at, o.estimated_delivery, o.actual_delivery,
        o.driver_id, o.is_urgent, o.outcome, o.delay_minutes, o.duration_minutes, o.distance_meters, o.tags,
        o.department, o.cost_center, o.internal_status, o.internal_order_id,
        NULL::text AS share_link, o.internal_notes, o.custom_rating, o.quotation_id,
        NULL::numeric(10,8) AS pickup_latitude, NULL::numeric(11,8) AS pickup_longitude,
        NULL::numeric(10,8) AS delivery_latitude, NULL::numeric(11,8) AS delivery_longitude,
        o.metadata, o.created_at, o.updated_at,
        NULL::text AS driver_phone, NULL::text AS pickup_contact_phone
   FROM public.lalamove_orders o
  WHERE public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')
     OR public.has_role(auth.uid(), 'operator') OR public.has_role(auth.uid(), 'viewer');
-- A conferencia das migrations exige que `drivers`, `lalamove_orders` e `lalamove_stops` nao estejam legiveis
-- inteiras por quem consulta, e o anon nao le nenhuma delas (20260902000000 revogou tudo de anon em public).
REVOKE SELECT ON public.drivers, public.lalamove_orders, public.lalamove_stops FROM anon;
GRANT SELECT ON public.drivers_safe_view, public.lalamove_stops_operator_view, public.orders_safe_view,
  public.orders_operator_view TO authenticated;
GRANT SELECT ON public.lalamove_uapi_snapshot, public.order_geo_events, public.webhook_events,
  public.lalamove_order_replacements TO authenticated;
GRANT SELECT ON public.lalamove_uapi_snapshot, public.alert_configurations, public.webhook_events,
  public.lalamove_order_replacements TO service_role;
GRANT SELECT ON public.order_geo_events, public.lalamove_order_replacements TO anon;
GRANT SELECT ON public.order_geo_events TO service_role;
CREATE POLICY "Authorized roles can view webhook events" ON public.webhook_events FOR SELECT TO authenticated USING (true);
CREATE POLICY order_geo_events_read ON public.order_geo_events FOR SELECT TO authenticated USING (true);
CREATE POLICY "Viewers can view alert configs" ON public.alert_configurations FOR SELECT TO authenticated USING (true);
-- Como na producao: a tabela tem RLS ligada. Sem isto as policies de alert_configurations ficam inertes
-- e o proprio superusuario (que e o "role authenticated" do SET ROLE no harness) nao e filtrado por elas.

ALTER TABLE public.alert_configurations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.alerts_sent ENABLE ROW LEVEL SECURITY;
