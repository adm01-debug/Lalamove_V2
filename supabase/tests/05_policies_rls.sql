-- GERADO por supabase/tests/run.sh — nao editar a mao.

-- has_role()/is_aal2()/current_aal2() reais, sem alteracao de logica.
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
      AND is_active = true
      AND (expires_at IS NULL OR expires_at > now())
      AND auth.uid() = _user_id
  )
$function$;
CREATE OR REPLACE FUNCTION public.is_aal2()
RETURNS BOOLEAN AS $$
BEGIN
  RETURN (SELECT auth.jwt() ->> 'aal' = 'aal2');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;
create or replace function public.current_aal2()
returns boolean
language sql
stable
as $$
  select coalesce((auth.jwt() ->> 'aal') = 'aal2', false);
$$;
-- O teste mede a RLS, nao a falta de GRANT: anon e authenticated recebem
-- EXECUTE em has_role e DML nas tabelas, como no Supabase de producao.
-- auth.uid() vive no schema auth: no Supabase, anon e authenticated tem USAGE nele.
GRANT USAGE ON SCHEMA auth TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO anon, authenticated, service_role;

DO $rls$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'active_tracking',
    'tracking_events',
    'alerts',
    'alerts_sent',
    'lalamove_orders',
    'lalamove_stops',
    'drivers',
    'driver_approval_queue',
    'driver_incidents',
    'lalamove_status_history',
    'user_roles',
    'permissions',
    'role_permissions'
  ] LOOP
    IF to_regclass('public.' || t) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
      EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO anon, authenticated, service_role', t);
    END IF;
  END LOOP;
END $rls$;


-- 20251231115949_817e6539-79a0-43fd-98e6-e7bb705cf1b2.sql:255
DROP POLICY IF EXISTS "Admins can manage all roles" ON public.user_roles;
CREATE POLICY "Admins can manage all roles" ON public.user_roles
FOR ALL USING (public.has_role(auth.uid(), 'admin'));

-- 20251231115949_817e6539-79a0-43fd-98e6-e7bb705cf1b2.sql:258
DROP POLICY IF EXISTS "Users can view own roles" ON public.user_roles;
CREATE POLICY "Users can view own roles" ON public.user_roles
FOR SELECT USING (auth.uid() = user_id);

-- 20251231115949_817e6539-79a0-43fd-98e6-e7bb705cf1b2.sql:262
DROP POLICY IF EXISTS "Anyone authenticated can view permissions" ON public.permissions;
CREATE POLICY "Anyone authenticated can view permissions" ON public.permissions
FOR SELECT USING (auth.uid() IS NOT NULL);

-- 20251231115949_817e6539-79a0-43fd-98e6-e7bb705cf1b2.sql:265
DROP POLICY IF EXISTS "Admins can manage permissions" ON public.permissions;
CREATE POLICY "Admins can manage permissions" ON public.permissions
FOR ALL USING (public.has_role(auth.uid(), 'admin'));

-- 20251231115949_817e6539-79a0-43fd-98e6-e7bb705cf1b2.sql:269
DROP POLICY IF EXISTS "Anyone authenticated can view role_permissions" ON public.role_permissions;
CREATE POLICY "Anyone authenticated can view role_permissions" ON public.role_permissions
FOR SELECT USING (auth.uid() IS NOT NULL);

-- 20251231115949_817e6539-79a0-43fd-98e6-e7bb705cf1b2.sql:272
DROP POLICY IF EXISTS "Admins can manage role_permissions" ON public.role_permissions;
CREATE POLICY "Admins can manage role_permissions" ON public.role_permissions
FOR ALL USING (public.has_role(auth.uid(), 'admin'));

-- 20260108144121_4432fc97-f0cf-4dab-95d5-4e66ed486768.sql:7
DROP POLICY IF EXISTS "Authenticated users can manage tracking" ON public.active_tracking;

-- 20260108144121_4432fc97-f0cf-4dab-95d5-4e66ed486768.sql:8
DROP POLICY IF EXISTS "Service role has full access to tracking" ON public.active_tracking;

-- 20260108144121_4432fc97-f0cf-4dab-95d5-4e66ed486768.sql:10
DROP POLICY IF EXISTS "Managers can insert tracking" ON public.active_tracking;
CREATE POLICY "Managers can insert tracking" ON public.active_tracking
FOR INSERT TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator'));

-- 20260108144121_4432fc97-f0cf-4dab-95d5-4e66ed486768.sql:14
DROP POLICY IF EXISTS "Managers can update tracking" ON public.active_tracking;
CREATE POLICY "Managers can update tracking" ON public.active_tracking
FOR UPDATE TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator'));

-- 20260108144121_4432fc97-f0cf-4dab-95d5-4e66ed486768.sql:18
DROP POLICY IF EXISTS "Admins can delete tracking" ON public.active_tracking;
CREATE POLICY "Admins can delete tracking" ON public.active_tracking
FOR DELETE TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager'));

-- 20260108144121_4432fc97-f0cf-4dab-95d5-4e66ed486768.sql:39
DROP POLICY IF EXISTS "Authenticated users can manage alerts" ON public.alerts;

-- 20260108144121_4432fc97-f0cf-4dab-95d5-4e66ed486768.sql:40
DROP POLICY IF EXISTS "Service role has full access to alerts" ON public.alerts;

-- 20260108144121_4432fc97-f0cf-4dab-95d5-4e66ed486768.sql:42
DROP POLICY IF EXISTS "Operators can insert alerts" ON public.alerts;
CREATE POLICY "Operators can insert alerts" ON public.alerts
FOR INSERT TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator'));

-- 20260108144121_4432fc97-f0cf-4dab-95d5-4e66ed486768.sql:46
DROP POLICY IF EXISTS "Operators can update alerts" ON public.alerts;
CREATE POLICY "Operators can update alerts" ON public.alerts
FOR UPDATE TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator'));

-- 20260108144121_4432fc97-f0cf-4dab-95d5-4e66ed486768.sql:50
DROP POLICY IF EXISTS "Managers can delete alerts" ON public.alerts;
CREATE POLICY "Managers can delete alerts" ON public.alerts
FOR DELETE TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager'));

-- 20260108144121_4432fc97-f0cf-4dab-95d5-4e66ed486768.sql:55
DROP POLICY IF EXISTS "Authenticated users can manage alerts sent" ON public.alerts_sent;

-- 20260108144121_4432fc97-f0cf-4dab-95d5-4e66ed486768.sql:56
DROP POLICY IF EXISTS "Service role has full access to alerts sent" ON public.alerts_sent;

-- 20260108144121_4432fc97-f0cf-4dab-95d5-4e66ed486768.sql:58
DROP POLICY IF EXISTS "System can insert alerts sent" ON public.alerts_sent;
CREATE POLICY "System can insert alerts sent" ON public.alerts_sent
FOR INSERT TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator'));

-- 20260108144121_4432fc97-f0cf-4dab-95d5-4e66ed486768.sql:62
DROP POLICY IF EXISTS "Managers can update alerts sent" ON public.alerts_sent;
CREATE POLICY "Managers can update alerts sent" ON public.alerts_sent
FOR UPDATE TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager'));

-- 20260108144121_4432fc97-f0cf-4dab-95d5-4e66ed486768.sql:66
DROP POLICY IF EXISTS "Admins can delete alerts sent" ON public.alerts_sent;
CREATE POLICY "Admins can delete alerts sent" ON public.alerts_sent
FOR DELETE TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- 20260108144121_4432fc97-f0cf-4dab-95d5-4e66ed486768.sql:138
DROP POLICY IF EXISTS "Authenticated users can manage approvals" ON public.driver_approval_queue;

-- 20260108144121_4432fc97-f0cf-4dab-95d5-4e66ed486768.sql:139
DROP POLICY IF EXISTS "Service role has full access to approvals" ON public.driver_approval_queue;

-- 20260108144121_4432fc97-f0cf-4dab-95d5-4e66ed486768.sql:141
DROP POLICY IF EXISTS "Managers can insert approvals" ON public.driver_approval_queue;
CREATE POLICY "Managers can insert approvals" ON public.driver_approval_queue
FOR INSERT TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager'));

-- 20260108144121_4432fc97-f0cf-4dab-95d5-4e66ed486768.sql:145
DROP POLICY IF EXISTS "Managers can update approvals" ON public.driver_approval_queue;
CREATE POLICY "Managers can update approvals" ON public.driver_approval_queue
FOR UPDATE TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager'));

-- 20260108144121_4432fc97-f0cf-4dab-95d5-4e66ed486768.sql:149
DROP POLICY IF EXISTS "Admins can delete approvals" ON public.driver_approval_queue;
CREATE POLICY "Admins can delete approvals" ON public.driver_approval_queue
FOR DELETE TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- 20260108144121_4432fc97-f0cf-4dab-95d5-4e66ed486768.sql:170
DROP POLICY IF EXISTS "Authenticated users can insert incidents" ON public.driver_incidents;

-- 20260108144121_4432fc97-f0cf-4dab-95d5-4e66ed486768.sql:171
DROP POLICY IF EXISTS "Service role has full access to incidents" ON public.driver_incidents;

-- 20260108144121_4432fc97-f0cf-4dab-95d5-4e66ed486768.sql:173
DROP POLICY IF EXISTS "Operators can insert incidents" ON public.driver_incidents;
CREATE POLICY "Operators can insert incidents" ON public.driver_incidents
FOR INSERT TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator'));

-- 20260108144121_4432fc97-f0cf-4dab-95d5-4e66ed486768.sql:177
DROP POLICY IF EXISTS "Managers can update incidents" ON public.driver_incidents;
CREATE POLICY "Managers can update incidents" ON public.driver_incidents
FOR UPDATE TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager'));

-- 20260108144121_4432fc97-f0cf-4dab-95d5-4e66ed486768.sql:181
DROP POLICY IF EXISTS "Admins can delete incidents" ON public.driver_incidents;
CREATE POLICY "Admins can delete incidents" ON public.driver_incidents
FOR DELETE TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- 20260108144121_4432fc97-f0cf-4dab-95d5-4e66ed486768.sql:201
DROP POLICY IF EXISTS "Authenticated users can insert drivers" ON public.drivers;

-- 20260108144121_4432fc97-f0cf-4dab-95d5-4e66ed486768.sql:202
DROP POLICY IF EXISTS "Authenticated users can update drivers" ON public.drivers;

-- 20260108144121_4432fc97-f0cf-4dab-95d5-4e66ed486768.sql:203
DROP POLICY IF EXISTS "Service role has full access to drivers" ON public.drivers;

-- 20260108144121_4432fc97-f0cf-4dab-95d5-4e66ed486768.sql:205
DROP POLICY IF EXISTS "Managers can insert drivers" ON public.drivers;
CREATE POLICY "Managers can insert drivers" ON public.drivers
FOR INSERT TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager'));

-- 20260108144121_4432fc97-f0cf-4dab-95d5-4e66ed486768.sql:209
DROP POLICY IF EXISTS "Managers can update drivers" ON public.drivers;
CREATE POLICY "Managers can update drivers" ON public.drivers
FOR UPDATE TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager'));

-- 20260108144121_4432fc97-f0cf-4dab-95d5-4e66ed486768.sql:213
DROP POLICY IF EXISTS "Admins can delete drivers" ON public.drivers;
CREATE POLICY "Admins can delete drivers" ON public.drivers
FOR DELETE TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- 20260108144121_4432fc97-f0cf-4dab-95d5-4e66ed486768.sql:248
DROP POLICY IF EXISTS "Authenticated users can insert orders" ON public.lalamove_orders;

-- 20260108144121_4432fc97-f0cf-4dab-95d5-4e66ed486768.sql:249
DROP POLICY IF EXISTS "Authenticated users can update orders" ON public.lalamove_orders;

-- 20260108144121_4432fc97-f0cf-4dab-95d5-4e66ed486768.sql:250
DROP POLICY IF EXISTS "Service role has full access to orders" ON public.lalamove_orders;

-- 20260108144121_4432fc97-f0cf-4dab-95d5-4e66ed486768.sql:252
DROP POLICY IF EXISTS "Operators can insert orders" ON public.lalamove_orders;
CREATE POLICY "Operators can insert orders" ON public.lalamove_orders
FOR INSERT TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator'));

-- 20260108144121_4432fc97-f0cf-4dab-95d5-4e66ed486768.sql:256
DROP POLICY IF EXISTS "Operators can update orders" ON public.lalamove_orders;
CREATE POLICY "Operators can update orders" ON public.lalamove_orders
FOR UPDATE TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator'));

-- 20260108144121_4432fc97-f0cf-4dab-95d5-4e66ed486768.sql:260
DROP POLICY IF EXISTS "Managers can delete orders" ON public.lalamove_orders;
CREATE POLICY "Managers can delete orders" ON public.lalamove_orders
FOR DELETE TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager'));

-- 20260108144121_4432fc97-f0cf-4dab-95d5-4e66ed486768.sql:295
DROP POLICY IF EXISTS "Admins can manage permissions" ON public.permissions;

-- 20260108144121_4432fc97-f0cf-4dab-95d5-4e66ed486768.sql:297
DROP POLICY IF EXISTS "Admins can insert permissions" ON public.permissions;
CREATE POLICY "Admins can insert permissions" ON public.permissions
FOR INSERT TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- 20260108144121_4432fc97-f0cf-4dab-95d5-4e66ed486768.sql:301
DROP POLICY IF EXISTS "Admins can update permissions" ON public.permissions;
CREATE POLICY "Admins can update permissions" ON public.permissions
FOR UPDATE TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- 20260108144121_4432fc97-f0cf-4dab-95d5-4e66ed486768.sql:305
DROP POLICY IF EXISTS "Admins can delete permissions" ON public.permissions;
CREATE POLICY "Admins can delete permissions" ON public.permissions
FOR DELETE TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- 20260108144121_4432fc97-f0cf-4dab-95d5-4e66ed486768.sql:325
DROP POLICY IF EXISTS "Admins can manage role permissions" ON public.role_permissions;

-- 20260108144121_4432fc97-f0cf-4dab-95d5-4e66ed486768.sql:327
DROP POLICY IF EXISTS "Admins can insert role permissions" ON public.role_permissions;
CREATE POLICY "Admins can insert role permissions" ON public.role_permissions
FOR INSERT TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- 20260108144121_4432fc97-f0cf-4dab-95d5-4e66ed486768.sql:331
DROP POLICY IF EXISTS "Admins can update role permissions" ON public.role_permissions;
CREATE POLICY "Admins can update role permissions" ON public.role_permissions
FOR UPDATE TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- 20260108144121_4432fc97-f0cf-4dab-95d5-4e66ed486768.sql:335
DROP POLICY IF EXISTS "Admins can delete role permissions" ON public.role_permissions;
CREATE POLICY "Admins can delete role permissions" ON public.role_permissions
FOR DELETE TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- 20260108144121_4432fc97-f0cf-4dab-95d5-4e66ed486768.sql:371
DROP POLICY IF EXISTS "Admins can manage user roles" ON public.user_roles;

-- 20260108144121_4432fc97-f0cf-4dab-95d5-4e66ed486768.sql:373
DROP POLICY IF EXISTS "Admins can insert user roles" ON public.user_roles;
CREATE POLICY "Admins can insert user roles" ON public.user_roles
FOR INSERT TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- 20260108144121_4432fc97-f0cf-4dab-95d5-4e66ed486768.sql:377
DROP POLICY IF EXISTS "Admins can update user roles" ON public.user_roles;
CREATE POLICY "Admins can update user roles" ON public.user_roles
FOR UPDATE TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- 20260108144121_4432fc97-f0cf-4dab-95d5-4e66ed486768.sql:381
DROP POLICY IF EXISTS "Admins can delete user roles" ON public.user_roles;
CREATE POLICY "Admins can delete user roles" ON public.user_roles
FOR DELETE TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- 20260108144200_f760b5fc-115e-4968-850b-f169eb73680a.sql:21
DROP POLICY IF EXISTS "Authenticated users can insert status history" ON public.lalamove_status_history;

-- 20260108144200_f760b5fc-115e-4968-850b-f169eb73680a.sql:22
DROP POLICY IF EXISTS "Service role has full access to status history" ON public.lalamove_status_history;

-- 20260108144200_f760b5fc-115e-4968-850b-f169eb73680a.sql:24
DROP POLICY IF EXISTS "Operators can insert status history" ON public.lalamove_status_history;
CREATE POLICY "Operators can insert status history" ON public.lalamove_status_history
FOR INSERT TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator'));

-- 20260108144200_f760b5fc-115e-4968-850b-f169eb73680a.sql:28
DROP POLICY IF EXISTS "Managers can update status history" ON public.lalamove_status_history;
CREATE POLICY "Managers can update status history" ON public.lalamove_status_history
FOR UPDATE TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager'));

-- 20260108144200_f760b5fc-115e-4968-850b-f169eb73680a.sql:32
DROP POLICY IF EXISTS "Admins can delete status history" ON public.lalamove_status_history;
CREATE POLICY "Admins can delete status history" ON public.lalamove_status_history
FOR DELETE TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- 20260108144200_f760b5fc-115e-4968-850b-f169eb73680a.sql:37
DROP POLICY IF EXISTS "Authenticated users can insert stops" ON public.lalamove_stops;

-- 20260108144200_f760b5fc-115e-4968-850b-f169eb73680a.sql:38
DROP POLICY IF EXISTS "Service role has full access to stops" ON public.lalamove_stops;

-- 20260108144200_f760b5fc-115e-4968-850b-f169eb73680a.sql:40
DROP POLICY IF EXISTS "Operators can insert stops" ON public.lalamove_stops;
CREATE POLICY "Operators can insert stops" ON public.lalamove_stops
FOR INSERT TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator'));

-- 20260108144200_f760b5fc-115e-4968-850b-f169eb73680a.sql:44
DROP POLICY IF EXISTS "Managers can update stops" ON public.lalamove_stops;
CREATE POLICY "Managers can update stops" ON public.lalamove_stops
FOR UPDATE TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager'));

-- 20260108144200_f760b5fc-115e-4968-850b-f169eb73680a.sql:48
DROP POLICY IF EXISTS "Admins can delete stops" ON public.lalamove_stops;
CREATE POLICY "Admins can delete stops" ON public.lalamove_stops
FOR DELETE TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- 20260108144200_f760b5fc-115e-4968-850b-f169eb73680a.sql:58
DROP POLICY IF EXISTS "Authenticated users can insert tracking events" ON public.tracking_events;

-- 20260108144200_f760b5fc-115e-4968-850b-f169eb73680a.sql:59
DROP POLICY IF EXISTS "Service role has full access to tracking events" ON public.tracking_events;

-- 20260108144200_f760b5fc-115e-4968-850b-f169eb73680a.sql:61
DROP POLICY IF EXISTS "Operators can insert tracking events" ON public.tracking_events;
CREATE POLICY "Operators can insert tracking events" ON public.tracking_events
FOR INSERT TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator'));

-- 20260108144200_f760b5fc-115e-4968-850b-f169eb73680a.sql:65
DROP POLICY IF EXISTS "Managers can update tracking events" ON public.tracking_events;
CREATE POLICY "Managers can update tracking events" ON public.tracking_events
FOR UPDATE TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager'));

-- 20260108144200_f760b5fc-115e-4968-850b-f169eb73680a.sql:69
DROP POLICY IF EXISTS "Admins can delete tracking events" ON public.tracking_events;
CREATE POLICY "Admins can delete tracking events" ON public.tracking_events
FOR DELETE TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- 20260109192815_1c974f36-bf8e-445d-946f-b60f19514693.sql:63
DROP POLICY IF EXISTS "Authenticated users can view alerts" ON public.alerts;

-- 20260109192815_1c974f36-bf8e-445d-946f-b60f19514693.sql:64
DROP POLICY IF EXISTS "Authorized roles can view alerts" ON public.alerts;

-- 20260109203903_cb6fe953-7015-4ae1-8a10-92aeb55e0171.sql:5
DROP POLICY IF EXISTS "Authenticated users can view tracking" ON public.active_tracking;

-- 20260109203903_cb6fe953-7015-4ae1-8a10-92aeb55e0171.sql:6
DROP POLICY IF EXISTS "Authorized roles can view tracking" ON public.active_tracking;
CREATE POLICY "Authorized roles can view tracking" ON public.active_tracking
  FOR SELECT USING (
    has_role(auth.uid(), 'admin'::app_role) OR 
    has_role(auth.uid(), 'manager'::app_role) OR 
    has_role(auth.uid(), 'operator'::app_role)
  );

-- 20260109203903_cb6fe953-7015-4ae1-8a10-92aeb55e0171.sql:23
DROP POLICY IF EXISTS "Authenticated users can view alerts sent" ON public.alerts_sent;

-- 20260109203903_cb6fe953-7015-4ae1-8a10-92aeb55e0171.sql:24
DROP POLICY IF EXISTS "Authorized roles can view alerts sent" ON public.alerts_sent;
CREATE POLICY "Authorized roles can view alerts sent" ON public.alerts_sent
  FOR SELECT USING (
    has_role(auth.uid(), 'admin'::app_role) OR 
    has_role(auth.uid(), 'manager'::app_role) OR 
    has_role(auth.uid(), 'operator'::app_role)
  );

-- 20260109203903_cb6fe953-7015-4ae1-8a10-92aeb55e0171.sql:64
DROP POLICY IF EXISTS "Authenticated users can view approvals" ON public.driver_approval_queue;

-- 20260109203903_cb6fe953-7015-4ae1-8a10-92aeb55e0171.sql:65
DROP POLICY IF EXISTS "Authorized roles can view approvals" ON public.driver_approval_queue;
CREATE POLICY "Authorized roles can view approvals" ON public.driver_approval_queue
  FOR SELECT USING (
    has_role(auth.uid(), 'admin'::app_role) OR 
    has_role(auth.uid(), 'manager'::app_role) OR 
    has_role(auth.uid(), 'operator'::app_role)
  );

-- 20260109203903_cb6fe953-7015-4ae1-8a10-92aeb55e0171.sql:82
DROP POLICY IF EXISTS "Authenticated users can view incidents" ON public.driver_incidents;

-- 20260109203903_cb6fe953-7015-4ae1-8a10-92aeb55e0171.sql:83
DROP POLICY IF EXISTS "Authorized roles can view incidents" ON public.driver_incidents;
CREATE POLICY "Authorized roles can view incidents" ON public.driver_incidents
  FOR SELECT USING (
    has_role(auth.uid(), 'admin'::app_role) OR 
    has_role(auth.uid(), 'manager'::app_role) OR 
    has_role(auth.uid(), 'operator'::app_role)
  );

-- 20260109203903_cb6fe953-7015-4ae1-8a10-92aeb55e0171.sql:100
DROP POLICY IF EXISTS "Authenticated users can view drivers" ON public.drivers;

-- 20260109203903_cb6fe953-7015-4ae1-8a10-92aeb55e0171.sql:101
DROP POLICY IF EXISTS "Authorized roles can view drivers" ON public.drivers;
CREATE POLICY "Authorized roles can view drivers" ON public.drivers
  FOR SELECT USING (
    has_role(auth.uid(), 'admin'::app_role) OR 
    has_role(auth.uid(), 'manager'::app_role) OR 
    has_role(auth.uid(), 'operator'::app_role)
  );

-- 20260109203903_cb6fe953-7015-4ae1-8a10-92aeb55e0171.sql:109
DROP POLICY IF EXISTS "Authenticated users can view orders" ON public.lalamove_orders;

-- 20260109203903_cb6fe953-7015-4ae1-8a10-92aeb55e0171.sql:110
DROP POLICY IF EXISTS "Authorized roles can view orders" ON public.lalamove_orders;
CREATE POLICY "Authorized roles can view orders" ON public.lalamove_orders
  FOR SELECT USING (
    has_role(auth.uid(), 'admin'::app_role) OR 
    has_role(auth.uid(), 'manager'::app_role) OR 
    has_role(auth.uid(), 'operator'::app_role)
  );

-- 20260109203903_cb6fe953-7015-4ae1-8a10-92aeb55e0171.sql:118
DROP POLICY IF EXISTS "Authenticated users can view status history" ON public.lalamove_status_history;

-- 20260109203903_cb6fe953-7015-4ae1-8a10-92aeb55e0171.sql:119
DROP POLICY IF EXISTS "Authorized roles can view status history" ON public.lalamove_status_history;
CREATE POLICY "Authorized roles can view status history" ON public.lalamove_status_history
  FOR SELECT USING (
    has_role(auth.uid(), 'admin'::app_role) OR 
    has_role(auth.uid(), 'manager'::app_role) OR 
    has_role(auth.uid(), 'operator'::app_role)
  );

-- 20260109203903_cb6fe953-7015-4ae1-8a10-92aeb55e0171.sql:127
DROP POLICY IF EXISTS "Authenticated users can view stops" ON public.lalamove_stops;

-- 20260109203903_cb6fe953-7015-4ae1-8a10-92aeb55e0171.sql:128
DROP POLICY IF EXISTS "Authorized roles can view stops" ON public.lalamove_stops;
CREATE POLICY "Authorized roles can view stops" ON public.lalamove_stops
  FOR SELECT USING (
    has_role(auth.uid(), 'admin'::app_role) OR 
    has_role(auth.uid(), 'manager'::app_role) OR 
    has_role(auth.uid(), 'operator'::app_role)
  );

-- 20260109203903_cb6fe953-7015-4ae1-8a10-92aeb55e0171.sql:163
DROP POLICY IF EXISTS "Authenticated users can view tracking events" ON public.tracking_events;

-- 20260109203903_cb6fe953-7015-4ae1-8a10-92aeb55e0171.sql:164
DROP POLICY IF EXISTS "Authorized roles can view tracking events" ON public.tracking_events;
CREATE POLICY "Authorized roles can view tracking events" ON public.tracking_events
  FOR SELECT USING (
    has_role(auth.uid(), 'admin'::app_role) OR 
    has_role(auth.uid(), 'manager'::app_role) OR 
    has_role(auth.uid(), 'operator'::app_role)
  );

-- 20260306010037_87ad0845-cb3e-48ca-a18d-a40f44d2422e.sql:7
DROP POLICY IF EXISTS "Authorized roles can view drivers" ON public.drivers;

-- 20260306010037_87ad0845-cb3e-48ca-a18d-a40f44d2422e.sql:51
DROP POLICY IF EXISTS "Authorized roles can view orders" ON public.lalamove_orders;

-- 20260306010157_2749db05-0155-4f69-8d62-ce8978871315.sql:23
DROP POLICY IF EXISTS "Authorized roles can view stops" ON public.lalamove_stops;

-- 20260516112923_4931320e-6f67-4667-8eae-490bb7d9564c.sql:39
DROP POLICY IF EXISTS "Admins require MFA to manage roles" ON public.user_roles;
    CREATE POLICY "Admins require MFA to manage roles"
    ON public.user_roles
    FOR ALL
    USING (
        (SELECT role FROM public.user_roles WHERE user_id = auth.uid()) = 'admin' 
        AND (auth.jwt() ->> 'aal' = 'aal2')
    );

-- 20260516112942_b9c0abe8-e1db-4359-beb0-161ccb805b61.sql:27
DROP POLICY IF EXISTS "Admins require MFA to manage roles" ON public.user_roles;
        CREATE POLICY "Admins require MFA to manage roles"
        ON public.user_roles
        FOR ALL
        TO authenticated
        USING (
            (SELECT role FROM public.user_roles WHERE user_id = auth.uid()) = 'admin' 
            AND (auth.jwt() ->> 'aal' = 'aal2')
        );

-- 20260712202439_22b0c67b-a04f-4143-8b53-6b8c6b659bc8.sql:2
DROP POLICY IF EXISTS "Admins can manage all roles" ON public.user_roles;

-- 20260712202439_22b0c67b-a04f-4143-8b53-6b8c6b659bc8.sql:3
DROP POLICY IF EXISTS "Admins require MFA to manage roles" ON public.user_roles;

-- 20260712202439_22b0c67b-a04f-4143-8b53-6b8c6b659bc8.sql:4
DROP POLICY IF EXISTS "Admins can insert user roles" ON public.user_roles;

-- 20260712202439_22b0c67b-a04f-4143-8b53-6b8c6b659bc8.sql:5
DROP POLICY IF EXISTS "Admins can update user roles" ON public.user_roles;

-- 20260712202439_22b0c67b-a04f-4143-8b53-6b8c6b659bc8.sql:6
DROP POLICY IF EXISTS "Admins can delete user roles" ON public.user_roles;

-- 20260712202439_22b0c67b-a04f-4143-8b53-6b8c6b659bc8.sql:9
DROP POLICY IF EXISTS "Users can view own roles" ON public.user_roles;

-- 20260712202439_22b0c67b-a04f-4143-8b53-6b8c6b659bc8.sql:10
DROP POLICY IF EXISTS "Users can view own roles" ON public.user_roles;
CREATE POLICY "Users can view own roles"
  ON public.user_roles FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'));

-- 20260712202439_22b0c67b-a04f-4143-8b53-6b8c6b659bc8.sql:17
DROP POLICY IF EXISTS "MFA admins can insert roles" ON public.user_roles;
CREATE POLICY "MFA admins can insert roles"
  ON public.user_roles FOR INSERT
  TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin') AND public.is_aal2());

-- 20260712202439_22b0c67b-a04f-4143-8b53-6b8c6b659bc8.sql:22
DROP POLICY IF EXISTS "MFA admins can update roles" ON public.user_roles;
CREATE POLICY "MFA admins can update roles"
  ON public.user_roles FOR UPDATE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin') AND public.is_aal2())
  WITH CHECK (public.has_role(auth.uid(), 'admin') AND public.is_aal2());

-- 20260712202439_22b0c67b-a04f-4143-8b53-6b8c6b659bc8.sql:28
DROP POLICY IF EXISTS "MFA admins can delete roles" ON public.user_roles;
CREATE POLICY "MFA admins can delete roles"
  ON public.user_roles FOR DELETE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin') AND public.is_aal2());

-- 20260712202918_b13ea951-2767-4823-ba17-2e40e9ddb2df.sql:2
DROP POLICY IF EXISTS "Anyone authenticated can view permissions" ON public.permissions;

-- 20260712202918_b13ea951-2767-4823-ba17-2e40e9ddb2df.sql:3
DROP POLICY IF EXISTS "Authorized roles can view permissions" ON public.permissions;
CREATE POLICY "Authorized roles can view permissions"
  ON public.permissions FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager'));

-- 20260712202918_b13ea951-2767-4823-ba17-2e40e9ddb2df.sql:9
DROP POLICY IF EXISTS "Anyone authenticated can view role_permissions" ON public.role_permissions;

-- 20260712202918_b13ea951-2767-4823-ba17-2e40e9ddb2df.sql:10
DROP POLICY IF EXISTS "Authorized roles can view role_permissions" ON public.role_permissions;
CREATE POLICY "Authorized roles can view role_permissions"
  ON public.role_permissions FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager'));

-- 20260828000001_seed_fix_rls.sql:9
DROP POLICY IF EXISTS "Authenticated users can view drivers" ON public.drivers;

-- 20260828000001_seed_fix_rls.sql:10
DROP POLICY IF EXISTS "Authenticated users can insert drivers" ON public.drivers;

-- 20260828000001_seed_fix_rls.sql:11
DROP POLICY IF EXISTS "Authenticated users can update drivers" ON public.drivers;

-- 20260828000001_seed_fix_rls.sql:12
DROP POLICY IF EXISTS "Service role has full access to drivers" ON public.drivers;

-- 20260828000001_seed_fix_rls.sql:14
DROP POLICY IF EXISTS "Public can view drivers" ON public.drivers;
CREATE POLICY "Public can view drivers" ON public.drivers FOR SELECT TO anon USING (true);

-- 20260828000001_seed_fix_rls.sql:15
DROP POLICY IF EXISTS "Public can insert drivers" ON public.drivers;
CREATE POLICY "Public can insert drivers" ON public.drivers FOR INSERT TO anon WITH CHECK (true);

-- 20260828000001_seed_fix_rls.sql:16
DROP POLICY IF EXISTS "Public can update drivers" ON public.drivers;
CREATE POLICY "Public can update drivers" ON public.drivers FOR UPDATE TO anon USING (true);

-- 20260828000001_seed_fix_rls.sql:17
DROP POLICY IF EXISTS "Service role full access drivers" ON public.drivers;
CREATE POLICY "Service role full access drivers" ON public.drivers FOR ALL TO service_role USING (true) WITH CHECK (true);

-- 20260828000001_seed_fix_rls.sql:20
DROP POLICY IF EXISTS "Authenticated users can view orders" ON public.lalamove_orders;

-- 20260828000001_seed_fix_rls.sql:21
DROP POLICY IF EXISTS "Authenticated users can insert orders" ON public.lalamove_orders;

-- 20260828000001_seed_fix_rls.sql:22
DROP POLICY IF EXISTS "Authenticated users can update orders" ON public.lalamove_orders;

-- 20260828000001_seed_fix_rls.sql:23
DROP POLICY IF EXISTS "Service role has full access to orders" ON public.lalamove_orders;

-- 20260828000001_seed_fix_rls.sql:25
DROP POLICY IF EXISTS "Public can view orders" ON public.lalamove_orders;
CREATE POLICY "Public can view orders" ON public.lalamove_orders FOR SELECT TO anon USING (true);

-- 20260828000001_seed_fix_rls.sql:26
DROP POLICY IF EXISTS "Public can insert orders" ON public.lalamove_orders;
CREATE POLICY "Public can insert orders" ON public.lalamove_orders FOR INSERT TO anon WITH CHECK (true);

-- 20260828000001_seed_fix_rls.sql:27
DROP POLICY IF EXISTS "Public can update orders" ON public.lalamove_orders;
CREATE POLICY "Public can update orders" ON public.lalamove_orders FOR UPDATE TO anon USING (true);

-- 20260828000001_seed_fix_rls.sql:28
DROP POLICY IF EXISTS "Service role full access orders" ON public.lalamove_orders;
CREATE POLICY "Service role full access orders" ON public.lalamove_orders FOR ALL TO service_role USING (true) WITH CHECK (true);

-- 20260828000001_seed_fix_rls.sql:31
DROP POLICY IF EXISTS "Authenticated users can view stops" ON public.lalamove_stops;

-- 20260828000001_seed_fix_rls.sql:32
DROP POLICY IF EXISTS "Authenticated users can insert stops" ON public.lalamove_stops;

-- 20260828000001_seed_fix_rls.sql:33
DROP POLICY IF EXISTS "Service role has full access to stops" ON public.lalamove_stops;

-- 20260828000001_seed_fix_rls.sql:35
DROP POLICY IF EXISTS "Public can view stops" ON public.lalamove_stops;
CREATE POLICY "Public can view stops" ON public.lalamove_stops FOR SELECT TO anon USING (true);

-- 20260828000001_seed_fix_rls.sql:36
DROP POLICY IF EXISTS "Public can insert stops" ON public.lalamove_stops;
CREATE POLICY "Public can insert stops" ON public.lalamove_stops FOR INSERT TO anon WITH CHECK (true);

-- 20260828000001_seed_fix_rls.sql:37
DROP POLICY IF EXISTS "Service role full access stops" ON public.lalamove_stops;
CREATE POLICY "Service role full access stops" ON public.lalamove_stops FOR ALL TO service_role USING (true) WITH CHECK (true);

-- 20260828000001_seed_fix_rls.sql:40
DROP POLICY IF EXISTS "Authenticated users can view status history" ON public.lalamove_status_history;

-- 20260828000001_seed_fix_rls.sql:41
DROP POLICY IF EXISTS "Authenticated users can insert status history" ON public.lalamove_status_history;

-- 20260828000001_seed_fix_rls.sql:42
DROP POLICY IF EXISTS "Service role has full access to status history" ON public.lalamove_status_history;

-- 20260828000001_seed_fix_rls.sql:44
DROP POLICY IF EXISTS "Public can view status history" ON public.lalamove_status_history;
CREATE POLICY "Public can view status history" ON public.lalamove_status_history FOR SELECT TO anon USING (true);

-- 20260828000001_seed_fix_rls.sql:45
DROP POLICY IF EXISTS "Public can insert status history" ON public.lalamove_status_history;
CREATE POLICY "Public can insert status history" ON public.lalamove_status_history FOR INSERT TO anon WITH CHECK (true);

-- 20260828000001_seed_fix_rls.sql:46
DROP POLICY IF EXISTS "Service role full access status history" ON public.lalamove_status_history;
CREATE POLICY "Service role full access status history" ON public.lalamove_status_history FOR ALL TO service_role USING (true) WITH CHECK (true);

-- 20260828000001_seed_fix_rls.sql:49
DROP POLICY IF EXISTS "Authenticated users can view incidents" ON public.driver_incidents;

-- 20260828000001_seed_fix_rls.sql:50
DROP POLICY IF EXISTS "Authenticated users can insert incidents" ON public.driver_incidents;

-- 20260828000001_seed_fix_rls.sql:51
DROP POLICY IF EXISTS "Service role has full access to incidents" ON public.driver_incidents;

-- 20260828000001_seed_fix_rls.sql:53
DROP POLICY IF EXISTS "Public can view incidents" ON public.driver_incidents;
CREATE POLICY "Public can view incidents" ON public.driver_incidents FOR SELECT TO anon USING (true);

-- 20260828000001_seed_fix_rls.sql:54
DROP POLICY IF EXISTS "Public can insert incidents" ON public.driver_incidents;
CREATE POLICY "Public can insert incidents" ON public.driver_incidents FOR INSERT TO anon WITH CHECK (true);

-- 20260828000001_seed_fix_rls.sql:55
DROP POLICY IF EXISTS "Service role full access incidents" ON public.driver_incidents;
CREATE POLICY "Service role full access incidents" ON public.driver_incidents FOR ALL TO service_role USING (true) WITH CHECK (true);

-- 20260828000001_seed_fix_rls.sql:58
DROP POLICY IF EXISTS "Authenticated users can manage approvals" ON public.driver_approval_queue;

-- 20260828000001_seed_fix_rls.sql:59
DROP POLICY IF EXISTS "Service role has full access to approvals" ON public.driver_approval_queue;

-- 20260828000001_seed_fix_rls.sql:61
DROP POLICY IF EXISTS "Public can view approvals" ON public.driver_approval_queue;
CREATE POLICY "Public can view approvals" ON public.driver_approval_queue FOR SELECT TO anon USING (true);

-- 20260828000001_seed_fix_rls.sql:62
DROP POLICY IF EXISTS "Public can insert approvals" ON public.driver_approval_queue;
CREATE POLICY "Public can insert approvals" ON public.driver_approval_queue FOR INSERT TO anon WITH CHECK (true);

-- 20260828000001_seed_fix_rls.sql:63
DROP POLICY IF EXISTS "Public can update approvals" ON public.driver_approval_queue;
CREATE POLICY "Public can update approvals" ON public.driver_approval_queue FOR UPDATE TO anon USING (true);

-- 20260828000001_seed_fix_rls.sql:64
DROP POLICY IF EXISTS "Service role full access approvals" ON public.driver_approval_queue;
CREATE POLICY "Service role full access approvals" ON public.driver_approval_queue FOR ALL TO service_role USING (true) WITH CHECK (true);

-- 20260828000001_seed_fix_rls.sql:67
DROP POLICY IF EXISTS "Authenticated users can view tracking" ON public.active_tracking;

-- 20260828000001_seed_fix_rls.sql:68
DROP POLICY IF EXISTS "Authenticated users can manage tracking" ON public.active_tracking;

-- 20260828000001_seed_fix_rls.sql:69
DROP POLICY IF EXISTS "Service role has full access to tracking" ON public.active_tracking;

-- 20260828000001_seed_fix_rls.sql:71
DROP POLICY IF EXISTS "Public can view tracking" ON public.active_tracking;
CREATE POLICY "Public can view tracking" ON public.active_tracking FOR SELECT TO anon USING (true);

-- 20260828000001_seed_fix_rls.sql:72
DROP POLICY IF EXISTS "Public can insert tracking" ON public.active_tracking;
CREATE POLICY "Public can insert tracking" ON public.active_tracking FOR INSERT TO anon WITH CHECK (true);

-- 20260828000001_seed_fix_rls.sql:73
DROP POLICY IF EXISTS "Public can update tracking" ON public.active_tracking;
CREATE POLICY "Public can update tracking" ON public.active_tracking FOR UPDATE TO anon USING (true);

-- 20260828000001_seed_fix_rls.sql:74
DROP POLICY IF EXISTS "Public can delete tracking" ON public.active_tracking;
CREATE POLICY "Public can delete tracking" ON public.active_tracking FOR DELETE TO anon USING (true);

-- 20260828000001_seed_fix_rls.sql:75
DROP POLICY IF EXISTS "Service role full access tracking" ON public.active_tracking;
CREATE POLICY "Service role full access tracking" ON public.active_tracking FOR ALL TO service_role USING (true) WITH CHECK (true);

-- 20260828000001_seed_fix_rls.sql:78
DROP POLICY IF EXISTS "Authenticated users can view tracking events" ON public.tracking_events;

-- 20260828000001_seed_fix_rls.sql:79
DROP POLICY IF EXISTS "Authenticated users can insert tracking events" ON public.tracking_events;

-- 20260828000001_seed_fix_rls.sql:80
DROP POLICY IF EXISTS "Service role has full access to tracking events" ON public.tracking_events;

-- 20260828000001_seed_fix_rls.sql:82
DROP POLICY IF EXISTS "Public can view tracking events" ON public.tracking_events;
CREATE POLICY "Public can view tracking events" ON public.tracking_events FOR SELECT TO anon USING (true);

-- 20260828000001_seed_fix_rls.sql:83
DROP POLICY IF EXISTS "Public can insert tracking events" ON public.tracking_events;
CREATE POLICY "Public can insert tracking events" ON public.tracking_events FOR INSERT TO anon WITH CHECK (true);

-- 20260828000001_seed_fix_rls.sql:84
DROP POLICY IF EXISTS "Service role full access tracking events" ON public.tracking_events;
CREATE POLICY "Service role full access tracking events" ON public.tracking_events FOR ALL TO service_role USING (true) WITH CHECK (true);

-- 20260828000001_seed_fix_rls.sql:87
DROP POLICY IF EXISTS "Authenticated users can view alerts" ON public.alerts;

-- 20260828000001_seed_fix_rls.sql:88
DROP POLICY IF EXISTS "Authenticated users can manage alerts" ON public.alerts;

-- 20260828000001_seed_fix_rls.sql:89
DROP POLICY IF EXISTS "Service role has full access to alerts" ON public.alerts;

-- 20260828000001_seed_fix_rls.sql:91
DROP POLICY IF EXISTS "Public can view alerts" ON public.alerts;
CREATE POLICY "Public can view alerts" ON public.alerts FOR SELECT TO anon USING (true);

-- 20260828000001_seed_fix_rls.sql:92
DROP POLICY IF EXISTS "Public can insert alerts" ON public.alerts;
CREATE POLICY "Public can insert alerts" ON public.alerts FOR INSERT TO anon WITH CHECK (true);

-- 20260828000001_seed_fix_rls.sql:93
DROP POLICY IF EXISTS "Public can update alerts" ON public.alerts;
CREATE POLICY "Public can update alerts" ON public.alerts FOR UPDATE TO anon USING (true);

-- 20260828000001_seed_fix_rls.sql:94
DROP POLICY IF EXISTS "Public can delete alerts" ON public.alerts;
CREATE POLICY "Public can delete alerts" ON public.alerts FOR DELETE TO anon USING (true);

-- 20260828000001_seed_fix_rls.sql:95
DROP POLICY IF EXISTS "Service role full access alerts" ON public.alerts;
CREATE POLICY "Service role full access alerts" ON public.alerts FOR ALL TO service_role USING (true) WITH CHECK (true);

-- 20260828000001_seed_fix_rls.sql:98
DROP POLICY IF EXISTS "Authenticated users can view alerts sent" ON public.alerts_sent;

-- 20260828000001_seed_fix_rls.sql:99
DROP POLICY IF EXISTS "Authenticated users can manage alerts sent" ON public.alerts_sent;

-- 20260828000001_seed_fix_rls.sql:100
DROP POLICY IF EXISTS "Service role has full access to alerts sent" ON public.alerts_sent;

-- 20260828000001_seed_fix_rls.sql:102
DROP POLICY IF EXISTS "Public can view alerts sent" ON public.alerts_sent;
CREATE POLICY "Public can view alerts sent" ON public.alerts_sent FOR SELECT TO anon USING (true);

-- 20260828000001_seed_fix_rls.sql:103
DROP POLICY IF EXISTS "Public can insert alerts sent" ON public.alerts_sent;
CREATE POLICY "Public can insert alerts sent" ON public.alerts_sent FOR INSERT TO anon WITH CHECK (true);

-- 20260828000001_seed_fix_rls.sql:104
DROP POLICY IF EXISTS "Service role full access alerts sent" ON public.alerts_sent;
CREATE POLICY "Service role full access alerts sent" ON public.alerts_sent FOR ALL TO service_role USING (true) WITH CHECK (true);

-- 20260828000002_dashboard_fixes.sql:8
DROP POLICY IF EXISTS "Users can view their own roles" ON public.user_roles;

-- 20260828000002_dashboard_fixes.sql:9
DROP POLICY IF EXISTS "Admins can manage user roles" ON public.user_roles;

-- 20260828000002_dashboard_fixes.sql:12
DROP POLICY IF EXISTS "Authenticated users can view roles" ON public.user_roles;
CREATE POLICY "Authenticated users can view roles" ON public.user_roles
  FOR SELECT TO authenticated USING (true);

-- 20260828000002_dashboard_fixes.sql:15
DROP POLICY IF EXISTS "Authenticated users can insert roles" ON public.user_roles;
CREATE POLICY "Authenticated users can insert roles" ON public.user_roles
  FOR INSERT TO authenticated WITH CHECK (true);

-- 20260828000002_dashboard_fixes.sql:18
DROP POLICY IF EXISTS "Authenticated users can update roles" ON public.user_roles;
CREATE POLICY "Authenticated users can update roles" ON public.user_roles
  FOR UPDATE TO authenticated USING (true);

-- 20260828000002_dashboard_fixes.sql:21
DROP POLICY IF EXISTS "Service role full access user_roles" ON public.user_roles;
CREATE POLICY "Service role full access user_roles" ON public.user_roles
  FOR ALL TO service_role USING (true) WITH CHECK (true);

-- 20260828000003_comprehensive_rls_fix.sql:10
DROP POLICY IF EXISTS "Authenticated users can view roles" ON public.user_roles;

-- 20260828000003_comprehensive_rls_fix.sql:11
DROP POLICY IF EXISTS "Authenticated users can insert roles" ON public.user_roles;

-- 20260828000003_comprehensive_rls_fix.sql:12
DROP POLICY IF EXISTS "Authenticated users can update roles" ON public.user_roles;

-- 20260828000003_comprehensive_rls_fix.sql:13
DROP POLICY IF EXISTS "Service role full access user_roles" ON public.user_roles;

-- 20260828000003_comprehensive_rls_fix.sql:14
DROP POLICY IF EXISTS "Users can view their own roles" ON public.user_roles;

-- 20260828000003_comprehensive_rls_fix.sql:15
DROP POLICY IF EXISTS "Admins can manage user roles" ON public.user_roles;

-- 20260828000003_comprehensive_rls_fix.sql:17
DROP POLICY IF EXISTS "Authenticated users can view roles" ON public.user_roles;
CREATE POLICY "Authenticated users can view roles" ON public.user_roles FOR SELECT TO authenticated USING (true);

-- 20260828000003_comprehensive_rls_fix.sql:18
DROP POLICY IF EXISTS "Authenticated users can insert roles" ON public.user_roles;
CREATE POLICY "Authenticated users can insert roles" ON public.user_roles FOR INSERT TO authenticated WITH CHECK (true);

-- 20260828000003_comprehensive_rls_fix.sql:19
DROP POLICY IF EXISTS "Authenticated users can update roles" ON public.user_roles;
CREATE POLICY "Authenticated users can update roles" ON public.user_roles FOR UPDATE TO authenticated USING (true);

-- 20260828000003_comprehensive_rls_fix.sql:20
DROP POLICY IF EXISTS "Service role full access user_roles" ON public.user_roles;
CREATE POLICY "Service role full access user_roles" ON public.user_roles FOR ALL TO service_role USING (true) WITH CHECK (true);

-- 20261122005320_fix_public_rls_bypass.sql:7
DROP POLICY IF EXISTS "Public can view drivers" ON public.drivers;

-- 20261122005320_fix_public_rls_bypass.sql:8
DROP POLICY IF EXISTS "Public can insert drivers" ON public.drivers;

-- 20261122005320_fix_public_rls_bypass.sql:9
DROP POLICY IF EXISTS "Public can update drivers" ON public.drivers;

-- 20261122005320_fix_public_rls_bypass.sql:10
DROP POLICY IF EXISTS "Public can view orders" ON public.lalamove_orders;

-- 20261122005320_fix_public_rls_bypass.sql:11
DROP POLICY IF EXISTS "Public can insert orders" ON public.lalamove_orders;

-- 20261122005320_fix_public_rls_bypass.sql:12
DROP POLICY IF EXISTS "Public can update orders" ON public.lalamove_orders;

-- 20261122005320_fix_public_rls_bypass.sql:13
DROP POLICY IF EXISTS "Public can view stops" ON public.lalamove_stops;

-- 20261122005320_fix_public_rls_bypass.sql:14
DROP POLICY IF EXISTS "Public can insert stops" ON public.lalamove_stops;

-- 20261122005320_fix_public_rls_bypass.sql:15
DROP POLICY IF EXISTS "Public can view status history" ON public.lalamove_status_history;

-- 20261122005320_fix_public_rls_bypass.sql:16
DROP POLICY IF EXISTS "Public can insert status history" ON public.lalamove_status_history;

-- 20261122005320_fix_public_rls_bypass.sql:17
DROP POLICY IF EXISTS "Public can view incidents" ON public.driver_incidents;

-- 20261122005320_fix_public_rls_bypass.sql:18
DROP POLICY IF EXISTS "Public can insert incidents" ON public.driver_incidents;

-- 20261122005320_fix_public_rls_bypass.sql:19
DROP POLICY IF EXISTS "Public can view approvals" ON public.driver_approval_queue;

-- 20261122005320_fix_public_rls_bypass.sql:20
DROP POLICY IF EXISTS "Public can insert approvals" ON public.driver_approval_queue;

-- 20261122005320_fix_public_rls_bypass.sql:21
DROP POLICY IF EXISTS "Public can update approvals" ON public.driver_approval_queue;

-- 20261122005320_fix_public_rls_bypass.sql:22
DROP POLICY IF EXISTS "Public can view tracking" ON public.active_tracking;

-- 20261122005320_fix_public_rls_bypass.sql:23
DROP POLICY IF EXISTS "Public can insert tracking" ON public.active_tracking;

-- 20261122005320_fix_public_rls_bypass.sql:24
DROP POLICY IF EXISTS "Public can update tracking" ON public.active_tracking;

-- 20261122005320_fix_public_rls_bypass.sql:25
DROP POLICY IF EXISTS "Public can delete tracking" ON public.active_tracking;

-- 20261122005320_fix_public_rls_bypass.sql:26
DROP POLICY IF EXISTS "Public can view tracking events" ON public.tracking_events;

-- 20261122005320_fix_public_rls_bypass.sql:27
DROP POLICY IF EXISTS "Public can insert tracking events" ON public.tracking_events;

-- 20261122005320_fix_public_rls_bypass.sql:28
DROP POLICY IF EXISTS "Public can view alerts" ON public.alerts;

-- 20261122005320_fix_public_rls_bypass.sql:29
DROP POLICY IF EXISTS "Public can insert alerts" ON public.alerts;

-- 20261122005320_fix_public_rls_bypass.sql:30
DROP POLICY IF EXISTS "Public can update alerts" ON public.alerts;

-- 20261122005320_fix_public_rls_bypass.sql:31
DROP POLICY IF EXISTS "Public can delete alerts" ON public.alerts;

-- 20261122005320_fix_public_rls_bypass.sql:32
DROP POLICY IF EXISTS "Public can view alerts sent" ON public.alerts_sent;

-- 20261122005320_fix_public_rls_bypass.sql:33
DROP POLICY IF EXISTS "Public can insert alerts sent" ON public.alerts_sent;

-- 20261122150100_fix_public_rls_bypass.sql:23
DROP POLICY IF EXISTS "Public can view drivers" ON public.drivers;

-- 20261122150100_fix_public_rls_bypass.sql:24
DROP POLICY IF EXISTS "Public can insert drivers" ON public.drivers;

-- 20261122150100_fix_public_rls_bypass.sql:25
DROP POLICY IF EXISTS "Public can update drivers" ON public.drivers;

-- 20261122150100_fix_public_rls_bypass.sql:28
DROP POLICY IF EXISTS "Public can view orders" ON public.lalamove_orders;

-- 20261122150100_fix_public_rls_bypass.sql:29
DROP POLICY IF EXISTS "Public can insert orders" ON public.lalamove_orders;

-- 20261122150100_fix_public_rls_bypass.sql:30
DROP POLICY IF EXISTS "Public can update orders" ON public.lalamove_orders;

-- 20261122150100_fix_public_rls_bypass.sql:33
DROP POLICY IF EXISTS "Public can view stops" ON public.lalamove_stops;

-- 20261122150100_fix_public_rls_bypass.sql:34
DROP POLICY IF EXISTS "Public can insert stops" ON public.lalamove_stops;

-- 20261122150100_fix_public_rls_bypass.sql:37
DROP POLICY IF EXISTS "Public can view status history" ON public.lalamove_status_history;

-- 20261122150100_fix_public_rls_bypass.sql:38
DROP POLICY IF EXISTS "Public can insert status history" ON public.lalamove_status_history;

-- 20261122150100_fix_public_rls_bypass.sql:41
DROP POLICY IF EXISTS "Public can view incidents" ON public.driver_incidents;

-- 20261122150100_fix_public_rls_bypass.sql:42
DROP POLICY IF EXISTS "Public can insert incidents" ON public.driver_incidents;

-- 20261122150100_fix_public_rls_bypass.sql:45
DROP POLICY IF EXISTS "Public can view approvals" ON public.driver_approval_queue;

-- 20261122150100_fix_public_rls_bypass.sql:46
DROP POLICY IF EXISTS "Public can insert approvals" ON public.driver_approval_queue;

-- 20261122150100_fix_public_rls_bypass.sql:47
DROP POLICY IF EXISTS "Public can update approvals" ON public.driver_approval_queue;

-- 20261122150100_fix_public_rls_bypass.sql:52
DROP POLICY IF EXISTS "Public can view tracking" ON public.active_tracking;

-- 20261122150100_fix_public_rls_bypass.sql:53
DROP POLICY IF EXISTS "Public can insert tracking" ON public.active_tracking;

-- 20261122150100_fix_public_rls_bypass.sql:54
DROP POLICY IF EXISTS "Public can update tracking" ON public.active_tracking;

-- 20261122150100_fix_public_rls_bypass.sql:55
DROP POLICY IF EXISTS "Public can delete tracking" ON public.active_tracking;

-- 20261122150100_fix_public_rls_bypass.sql:58
DROP POLICY IF EXISTS "Public can view tracking events" ON public.tracking_events;

-- 20261122150100_fix_public_rls_bypass.sql:59
DROP POLICY IF EXISTS "Public can insert tracking events" ON public.tracking_events;

-- 20261122150100_fix_public_rls_bypass.sql:62
DROP POLICY IF EXISTS "Public can view alerts" ON public.alerts;

-- 20261122150100_fix_public_rls_bypass.sql:63
DROP POLICY IF EXISTS "Public can insert alerts" ON public.alerts;

-- 20261122150100_fix_public_rls_bypass.sql:64
DROP POLICY IF EXISTS "Public can update alerts" ON public.alerts;

-- 20261122150100_fix_public_rls_bypass.sql:65
DROP POLICY IF EXISTS "Public can delete alerts" ON public.alerts;

-- 20261122150100_fix_public_rls_bypass.sql:68
DROP POLICY IF EXISTS "Public can view alerts sent" ON public.alerts_sent;

-- 20261122150100_fix_public_rls_bypass.sql:69
DROP POLICY IF EXISTS "Public can insert alerts sent" ON public.alerts_sent;

-- 20261128140000_harden_user_roles_rls.sql:22
drop policy if exists "Authenticated users can insert roles" on public.user_roles;

-- 20261128140000_harden_user_roles_rls.sql:23
drop policy if exists "Authenticated users can update roles" on public.user_roles;

-- 20261128140000_harden_user_roles_rls.sql:27
drop policy if exists "Authenticated users can view roles" on public.user_roles;

-- 20261128140000_harden_user_roles_rls.sql:28
drop policy if exists "Users can view own roles" on public.user_roles;

-- 20261128140000_harden_user_roles_rls.sql:29
DROP POLICY IF EXISTS "Users can view own roles" ON public.user_roles;
create policy "Users can view own roles" on public.user_roles
  for select to authenticated
  using (auth.uid() = user_id or public.has_role(auth.uid(), 'admin'::public.app_role));

-- 20261219094500_policies_mortas_e_leitura_com_mfa.sql:30
drop policy if exists "MFA admins can insert roles" on public.user_roles;

-- 20261219094500_policies_mortas_e_leitura_com_mfa.sql:31
drop policy if exists "MFA admins can update roles" on public.user_roles;

-- 20261219094500_policies_mortas_e_leitura_com_mfa.sql:32
drop policy if exists "MFA admins can delete roles" on public.user_roles;

-- 20261219094500_policies_mortas_e_leitura_com_mfa.sql:34
DROP POLICY IF EXISTS "MFA admins can insert roles" ON public.user_roles;
create policy "MFA admins can insert roles"
  on public.user_roles for insert
  to authenticated
  with check (public.has_role(auth.uid(), 'admin') and public.current_aal2());

-- 20261219094500_policies_mortas_e_leitura_com_mfa.sql:39
DROP POLICY IF EXISTS "MFA admins can update roles" ON public.user_roles;
create policy "MFA admins can update roles"
  on public.user_roles for update
  to authenticated
  using (public.has_role(auth.uid(), 'admin') and public.current_aal2())
  with check (public.has_role(auth.uid(), 'admin') and public.current_aal2());

-- 20261219094500_policies_mortas_e_leitura_com_mfa.sql:45
DROP POLICY IF EXISTS "MFA admins can delete roles" ON public.user_roles;
create policy "MFA admins can delete roles"
  on public.user_roles for delete
  to authenticated
  using (public.has_role(auth.uid(), 'admin') and public.current_aal2());

-- 20261226093000_policies_mortas_e_leitura_com_mfa.sql:30
drop policy if exists "MFA admins can insert roles" on public.user_roles;

-- 20261226093000_policies_mortas_e_leitura_com_mfa.sql:31
drop policy if exists "MFA admins can update roles" on public.user_roles;

-- 20261226093000_policies_mortas_e_leitura_com_mfa.sql:32
drop policy if exists "MFA admins can delete roles" on public.user_roles;

-- 20261226093000_policies_mortas_e_leitura_com_mfa.sql:34
DROP POLICY IF EXISTS "MFA admins can insert roles" ON public.user_roles;
create policy "MFA admins can insert roles"
  on public.user_roles for insert
  to authenticated
  with check (public.has_role(auth.uid(), 'admin') and public.current_aal2());

-- 20261226093000_policies_mortas_e_leitura_com_mfa.sql:39
DROP POLICY IF EXISTS "MFA admins can update roles" ON public.user_roles;
create policy "MFA admins can update roles"
  on public.user_roles for update
  to authenticated
  using (public.has_role(auth.uid(), 'admin') and public.current_aal2())
  with check (public.has_role(auth.uid(), 'admin') and public.current_aal2());

-- 20261226093000_policies_mortas_e_leitura_com_mfa.sql:45
DROP POLICY IF EXISTS "MFA admins can delete roles" ON public.user_roles;
create policy "MFA admins can delete roles"
  on public.user_roles for delete
  to authenticated
  using (public.has_role(auth.uid(), 'admin') and public.current_aal2());

-- 20261226161601_role_permissions_escrita_exige_aal2.sql:16
DROP POLICY IF EXISTS "Admins can manage role_permissions" ON public.role_permissions;

-- 20261226161601_role_permissions_escrita_exige_aal2.sql:18
DROP POLICY IF EXISTS "Admins can insert role permissions" ON public.role_permissions;

-- 20261226161601_role_permissions_escrita_exige_aal2.sql:19
DROP POLICY IF EXISTS "Admins can insert role permissions" ON public.role_permissions;
CREATE POLICY "Admins can insert role permissions" ON public.role_permissions
  FOR INSERT TO authenticated
  WITH CHECK (public.has_role((SELECT auth.uid()), 'admin') AND public.current_aal2());

-- 20261226161601_role_permissions_escrita_exige_aal2.sql:23
DROP POLICY IF EXISTS "Admins can update role permissions" ON public.role_permissions;

-- 20261226161601_role_permissions_escrita_exige_aal2.sql:24
DROP POLICY IF EXISTS "Admins can update role permissions" ON public.role_permissions;
CREATE POLICY "Admins can update role permissions" ON public.role_permissions
  FOR UPDATE TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin') AND public.current_aal2())
  WITH CHECK (public.has_role((SELECT auth.uid()), 'admin') AND public.current_aal2());

-- 20261226161601_role_permissions_escrita_exige_aal2.sql:29
DROP POLICY IF EXISTS "Admins can delete role permissions" ON public.role_permissions;

-- 20261226161601_role_permissions_escrita_exige_aal2.sql:30
DROP POLICY IF EXISTS "Admins can delete role permissions" ON public.role_permissions;
CREATE POLICY "Admins can delete role permissions" ON public.role_permissions
  FOR DELETE TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin') AND public.current_aal2());

-- 20261230140000_pedido_arquiva_em_vez_de_apagar.sql:33
DROP POLICY IF EXISTS "Managers can delete orders" ON public.lalamove_orders;

-- 20261230140000_pedido_arquiva_em_vez_de_apagar.sql:34
DROP POLICY IF EXISTS "Admins can delete drivers"   ON public.drivers;

-- 20261230140000_pedido_arquiva_em_vez_de_apagar.sql:37
DROP POLICY IF EXISTS "Operators can update orders" ON public.lalamove_orders;

-- 20261230140000_pedido_arquiva_em_vez_de_apagar.sql:38
DROP POLICY IF EXISTS "Operators can update orders" ON public.lalamove_orders;
CREATE POLICY "Operators can update orders" ON public.lalamove_orders
  FOR UPDATE TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    OR public.has_role(auth.uid(), 'manager'::public.app_role)
    OR public.has_role(auth.uid(), 'operator'::public.app_role)
  )
  WITH CHECK (
    (public.has_role(auth.uid(), 'admin'::public.app_role)
     OR public.has_role(auth.uid(), 'manager'::public.app_role)
     OR public.has_role(auth.uid(), 'operator'::public.app_role))
    AND current_aal2()
  );

-- 20261230140000_pedido_arquiva_em_vez_de_apagar.sql:52
DROP POLICY IF EXISTS "Managers can update drivers" ON public.drivers;

-- 20261230140000_pedido_arquiva_em_vez_de_apagar.sql:53
DROP POLICY IF EXISTS "Managers can update drivers" ON public.drivers;
CREATE POLICY "Managers can update drivers" ON public.drivers
  FOR UPDATE TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    OR public.has_role(auth.uid(), 'manager'::public.app_role)
  )
  WITH CHECK (
    (public.has_role(auth.uid(), 'admin'::public.app_role)
     OR public.has_role(auth.uid(), 'manager'::public.app_role))
    AND current_aal2()
  );

-- 20261230140000_pedido_arquiva_em_vez_de_apagar.sql:143
DROP POLICY IF EXISTS "Operators can update orders" ON public.lalamove_orders;

-- 20261230140000_pedido_arquiva_em_vez_de_apagar.sql:144
DROP POLICY IF EXISTS "Operators can update orders" ON public.lalamove_orders;
CREATE POLICY "Operators can update orders" ON public.lalamove_orders
  FOR UPDATE TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    OR public.has_role(auth.uid(), 'manager'::public.app_role)
    OR public.has_role(auth.uid(), 'operator'::public.app_role)
  )
  WITH CHECK (
    (public.has_role(auth.uid(), 'admin'::public.app_role)
     OR public.has_role(auth.uid(), 'manager'::public.app_role)
     OR public.has_role(auth.uid(), 'operator'::public.app_role))
    AND current_aal2()
  );

-- 20261231123000_escrita_sensivel_exige_mfa.sql:30
drop policy if exists "Operators can update orders" on public.lalamove_orders;

-- 20261231123000_escrita_sensivel_exige_mfa.sql:45
drop policy if exists "Managers can delete orders" on public.lalamove_orders;

-- 20261231123000_escrita_sensivel_exige_mfa.sql:55
drop policy if exists "Managers can insert drivers" on public.drivers;

-- 20261231123000_escrita_sensivel_exige_mfa.sql:64
drop policy if exists "Managers can update drivers" on public.drivers;

-- 20261231123000_escrita_sensivel_exige_mfa.sql:77
drop policy if exists "Admins can delete drivers" on public.drivers;

-- 20261231123000_escrita_sensivel_exige_mfa.sql:85
drop policy if exists "Managers can update stops" on public.lalamove_stops;

-- 20261231123000_escrita_sensivel_exige_mfa.sql:98
drop policy if exists "Admins can delete stops" on public.lalamove_stops;

-- 20270101120000_stops_sem_delete.sql:28
DROP POLICY IF EXISTS "Admins can delete stops"   ON public.lalamove_stops;

-- 20270101120000_stops_sem_delete.sql:29
DROP POLICY IF EXISTS "Managers can delete orders" ON public.lalamove_orders;

-- 20270101120000_stops_sem_delete.sql:30
DROP POLICY IF EXISTS "Admins can delete drivers"  ON public.drivers;

-- 20270110003000_mfa_em_permissions_e_mensageria.sql:31
DROP POLICY IF EXISTS "Admins can insert permissions" ON public.permissions;

-- 20270110003000_mfa_em_permissions_e_mensageria.sql:32
DROP POLICY IF EXISTS "Admins can insert permissions" ON public.permissions;
CREATE POLICY "Admins can insert permissions" ON public.permissions
  FOR INSERT TO authenticated
  WITH CHECK (public.has_role((SELECT auth.uid()), 'admin') AND public.current_aal2());

-- 20270110003000_mfa_em_permissions_e_mensageria.sql:36
DROP POLICY IF EXISTS "Admins can update permissions" ON public.permissions;

-- 20270110003000_mfa_em_permissions_e_mensageria.sql:37
DROP POLICY IF EXISTS "Admins can update permissions" ON public.permissions;
CREATE POLICY "Admins can update permissions" ON public.permissions
  FOR UPDATE TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin') AND public.current_aal2())
  WITH CHECK (public.has_role((SELECT auth.uid()), 'admin') AND public.current_aal2());

-- 20270110003000_mfa_em_permissions_e_mensageria.sql:42
DROP POLICY IF EXISTS "Admins can delete permissions" ON public.permissions;

-- 20270110003000_mfa_em_permissions_e_mensageria.sql:43
DROP POLICY IF EXISTS "Admins can delete permissions" ON public.permissions;
CREATE POLICY "Admins can delete permissions" ON public.permissions
  FOR DELETE TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin') AND public.current_aal2());

