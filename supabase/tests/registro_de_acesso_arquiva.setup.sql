-- As seis tabelas de registro de acesso, no banco proprio criado pelo setup da 20270110170000
-- (ver run.sh). Colunas reduzidas; regras e permissoes como as que estao no ar.
\set ON_ERROR_STOP on
CREATE TABLE public.blocked_ips (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), ip_address inet NOT NULL UNIQUE,
  reason text, expires_at timestamptz, is_permanent boolean DEFAULT false);
CREATE TABLE public.ip_whitelist (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), ip_address inet NOT NULL, description text NOT NULL);
CREATE TABLE public.login_attempts (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), email text, ip_address inet,
  last_attempt_at timestamptz DEFAULT now());
CREATE TABLE public.mfa_sessions (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL, factor_id text);
CREATE TABLE public.user_devices (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL, device_fingerprint text);
CREATE TABLE public.new_device_alerts (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL,
  device_id uuid REFERENCES public.user_devices(id) ON DELETE CASCADE);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.blocked_ips, public.ip_whitelist, public.login_attempts,
  public.mfa_sessions, public.user_devices, public.new_device_alerts TO authenticated, service_role;
DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['blocked_ips','ip_whitelist','login_attempts','mfa_sessions','user_devices','new_device_alerts'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
  END LOOP;
  FOREACH t IN ARRAY ARRAY['mfa_sessions','user_devices','new_device_alerts'] LOOP
    EXECUTE format($q$CREATE POLICY "dono ve" ON public.%I FOR SELECT TO authenticated USING (auth.uid() = user_id)$q$, t);
    EXECUTE format($q$CREATE POLICY "dono ou admin apaga" ON public.%I FOR DELETE TO authenticated
      USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'))$q$, t);
  END LOOP;
END $$;
CREATE POLICY "admin gerencia bloqueios" ON public.blocked_ips FOR ALL USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admin gerencia liberados" ON public.ip_whitelist FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin') AND public.current_aal2());
CREATE POLICY "admin le tentativas" ON public.login_attempts FOR SELECT USING (public.has_role(auth.uid(), 'admin'));
