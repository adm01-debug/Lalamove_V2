-- E166: o minimo que as escritas de cancelar/editar pedido, editar/aprovar motorista e
-- configurar usam, em banco proprio. Estrutura (tipos, colunas, policies e funcoes) igual a
-- producao lida em pg_policies/pg_get_functiondef; o papel e o segundo fator vem da sessao de teste.
\set ON_ERROR_STOP on
DROP DATABASE IF EXISTS lalamove_papel_mfa;
CREATE DATABASE lalamove_papel_mfa;
\c lalamove_papel_mfa
DO $$ BEGIN CREATE ROLE anon NOLOGIN; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE ROLE authenticated NOLOGIN; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE ROLE service_role NOLOGIN BYPASSRLS; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
GRANT USAGE ON SCHEMA public TO anon, authenticated;
CREATE SCHEMA auth;GRANT USAGE ON SCHEMA auth TO PUBLIC;
CREATE SCHEMA IF NOT EXISTS extensions;
CREATE FUNCTION extensions.uuid_nil() RETURNS uuid LANGUAGE sql IMMUTABLE AS $$ SELECT '00000000-0000-0000-0000-000000000000'::uuid $$;
-- Sessao de teste como o PostgREST entrega: auth.uid() le o 'sub' e current_aal2() le o 'aal' do mesmo JWT.
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
  $$ SELECT nullif(current_setting('request.jwt.claims', true)::jsonb ->> 'sub', '')::uuid $$;
CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS
  $$ SELECT coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
CREATE TYPE public.app_role AS ENUM ('admin', 'manager', 'operator', 'viewer');
CREATE TYPE public.approval_status AS ENUM ('PENDING', 'APPROVED', 'REJECTED');
CREATE TYPE public.driver_status AS ENUM ('APPROVED', 'PENDING_APPROVAL', 'BLOCKED', 'WHITELIST', 'BLACKLIST');
CREATE TYPE public.order_status AS ENUM ('PENDING', 'ASSIGNING_DRIVER', 'ON_GOING', 'PICKED_UP', 'COMPLETED', 'CANCELLED', 'REJECTED', 'EXPIRED');
CREATE FUNCTION public.current_aal2() RETURNS boolean LANGUAGE sql STABLE AS
  $$ SELECT coalesce((auth.jwt() ->> 'aal') = 'aal2', false) $$;
CREATE TABLE public.user_roles (
  user_id uuid NOT NULL,
  role public.app_role NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  expires_at timestamptz
);
GRANT SELECT ON public.user_roles TO authenticated, anon;
-- has_role como esta em producao (pg_get_functiondef lido em 01/01): le a tabela, nao a sessao de teste.
CREATE FUNCTION public.has_role(_user_id uuid, _role public.app_role) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role AND is_active = true
      AND (expires_at IS NULL OR expires_at > now()) AND auth.uid() = _user_id
  )
$function$;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO PUBLIC, anon, authenticated, service_role;
INSERT INTO public.user_roles (user_id, role) VALUES
  ('00000000-0000-0000-0000-00000000aaaa', 'admin'),
  ('00000000-0000-0000-0000-00000000aaaa', 'manager'),
  ('00000000-0000-0000-0000-00000000aaaa', 'operator'),
  ('00000000-0000-0000-0000-00000000aaaa', 'viewer');

CREATE TABLE public.lalamove_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  status public.order_status NOT NULL DEFAULT 'PENDING',
  lalamove_status text,
  total_cost numeric,
  customer_phone text,
  pickup_contact_phone text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  actual_delivery timestamptz
);
CREATE TABLE public.lalamove_status_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.lalamove_orders(id),
  status text,
  old_status text,
  change_reason text,
  metadata jsonb
);
CREATE TABLE public.pedido_telefones_digitados (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id uuid NOT NULL REFERENCES public.lalamove_orders(id) ON DELETE RESTRICT,
  papel text NOT NULL CHECK (papel IN ('coleta', 'entrega', 'parada')),
  stop_index integer,
  nome text,
  telefone text NOT NULL CHECK (btrim(telefone) <> ''),
  origem text NOT NULL DEFAULT 'digitado' CHECK (origem = 'digitado'),
  informado_por uuid,
  informado_em timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.drivers (
  id uuid PRIMARY KEY,
  name text NOT NULL,
  status public.driver_status NOT NULL DEFAULT 'PENDING_APPROVAL',
  whitelisted boolean DEFAULT false,
  blacklisted boolean DEFAULT false,
  risk_level text,
  risk_score numeric DEFAULT 5.0,
  blacklist_reason text
);
CREATE TABLE public.driver_approval_queue (
  id uuid PRIMARY KEY,
  driver_id uuid NOT NULL REFERENCES public.drivers(id),
  order_id uuid,
  status public.approval_status NOT NULL DEFAULT 'PENDING',
  risk_score numeric NOT NULL DEFAULT 5.0,
  reviewed_at timestamptz,
  reviewed_by uuid,
  decision_notes text
);
CREATE TABLE public.permissions (
  id uuid PRIMARY KEY,
  role public.app_role NOT NULL,
  resource text NOT NULL,
  action text NOT NULL,
  allowed boolean NOT NULL DEFAULT false
);
CREATE TABLE public.messaging_settings (
  id uuid PRIMARY KEY,
  auto_notify_supplier boolean NOT NULL DEFAULT false
);

-- Funcoes como estao no ar hoje, antes desta migration (lidas de producao).
CREATE FUNCTION public.aplicar_transicao_status_pedido(p_order_id uuid, p_status_esperado text, p_novo_status text, p_lalamove_status text, p_change_reason text, p_metadata jsonb)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public', 'pg_temp' AS $f$
BEGIN
  UPDATE public.lalamove_orders
     SET status          = p_novo_status::public.order_status,
         updated_at      = now(),
         lalamove_status = COALESCE(NULLIF(p_lalamove_status, ''), lalamove_status),
         actual_delivery = CASE WHEN p_novo_status = 'COMPLETED' THEN now() ELSE actual_delivery END
   WHERE id = p_order_id
     AND (p_status_esperado IS NULL OR status::text = p_status_esperado);
  IF NOT FOUND THEN
    RETURN false;
  END IF;
  INSERT INTO public.lalamove_status_history (order_id, status, old_status, change_reason, metadata)
  VALUES (p_order_id, p_novo_status, p_status_esperado, p_change_reason, COALESCE(p_metadata, '{}'::jsonb));
  RETURN true;
END;
$f$;
REVOKE ALL ON FUNCTION public.aplicar_transicao_status_pedido(uuid, text, text, text, text, jsonb) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.aplicar_transicao_status_pedido(uuid, text, text, text, text, jsonb) TO service_role;

CREATE FUNCTION public.pedido_telefones_digitados_so_acrescenta() RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $f$
BEGIN
  RAISE EXCEPTION 'telefone_digitado_nao_se_apaga' USING ERRCODE = '42501';
END;
$f$;
CREATE TRIGGER so_acrescenta BEFORE UPDATE OR DELETE ON public.pedido_telefones_digitados
  FOR EACH ROW EXECUTE FUNCTION public.pedido_telefones_digitados_so_acrescenta();

CREATE FUNCTION public.guardar_telefone_digitado(p_order_id uuid, p_papel text, p_stop_index integer, p_nome text, p_telefone text)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $f$
  INSERT INTO public.pedido_telefones_digitados (order_id, papel, stop_index, nome, telefone, informado_por)
  SELECT p_order_id, p_papel, p_stop_index, nullif(btrim(p_nome), ''), btrim(p_telefone), auth.uid()
   WHERE nullif(btrim(p_telefone), '') IS NOT NULL
     AND position('*' IN p_telefone) = 0
     AND btrim(p_telefone) IS DISTINCT FROM (
       SELECT t.telefone FROM public.pedido_telefones_digitados t
        WHERE t.order_id = p_order_id AND t.papel = p_papel
          AND t.stop_index IS NOT DISTINCT FROM p_stop_index
        ORDER BY t.id DESC LIMIT 1);
$f$;
REVOKE ALL ON FUNCTION public.guardar_telefone_digitado(uuid, text, integer, text, text) FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION public.guardar_telefones_do_pedido() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $f$
BEGIN
  IF TG_TABLE_NAME = 'lalamove_orders' THEN
    PERFORM public.guardar_telefone_digitado(NEW.id, 'coleta', NULL, NEW.pickup_contact_phone, NEW.pickup_contact_phone);
    PERFORM public.guardar_telefone_digitado(NEW.id, 'entrega', NULL, NEW.customer_phone, NEW.customer_phone);
  ELSE
    PERFORM public.guardar_telefone_digitado(NEW.order_id, 'parada', NEW.stop_index, NULL, NEW.contact_phone);
  END IF;
  RETURN NULL;
END;
$f$;
REVOKE ALL ON FUNCTION public.guardar_telefones_do_pedido() FROM PUBLIC, anon, authenticated, service_role;
CREATE TRIGGER guardar_telefones_do_pedido AFTER INSERT OR UPDATE OF customer_phone, pickup_contact_phone ON public.lalamove_orders
  FOR EACH ROW EXECUTE FUNCTION public.guardar_telefones_do_pedido();

-- As tres RPCs da fila de motorista, corpo igual ao que esta no ar (so papel, sem 2FA).
CREATE FUNCTION public.aprovar_motorista_da_fila(p_approval_id uuid, p_notes text DEFAULT NULL::text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $f$
DECLARE
  v_driver_id uuid;
  v_linhas integer;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'aprovacao exige usuario autenticado' USING ERRCODE = '42501';
  END IF;
  IF NOT (public.has_role(auth.uid(), 'admin'::public.app_role)
       OR public.has_role(auth.uid(), 'manager'::public.app_role)) THEN
    RAISE EXCEPTION 'aprovacao de motorista exige papel admin ou manager'
      USING ERRCODE = '42501';
  END IF;
  UPDATE public.driver_approval_queue
     SET status = 'APPROVED', reviewed_at = now(), reviewed_by = auth.uid(),
         decision_notes = COALESCE(p_notes, 'Aprovado manualmente')
   WHERE id = p_approval_id AND status = 'PENDING'
  RETURNING driver_id INTO v_driver_id;
  IF v_driver_id IS NULL THEN
    RETURN false;
  END IF;
  UPDATE public.drivers SET status = 'APPROVED'
   WHERE id = v_driver_id AND status = 'PENDING_APPROVAL';
  GET DIAGNOSTICS v_linhas = ROW_COUNT;
  IF v_linhas = 0 THEN
    RAISE EXCEPTION 'motorista nao esta mais aguardando aprovacao' USING ERRCODE = 'P0001';
  END IF;
  RETURN true;
END;
$f$;
REVOKE ALL ON FUNCTION public.aprovar_motorista_da_fila(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.aprovar_motorista_da_fila(uuid, text) TO authenticated, service_role;

CREATE FUNCTION public.rejeitar_motorista_da_fila(p_approval_id uuid, p_notes text DEFAULT NULL::text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $f$
DECLARE
  v_driver_id uuid;
  v_linhas integer;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'rejeicao exige usuario autenticado' USING ERRCODE = '42501';
  END IF;
  IF NOT (public.has_role(auth.uid(), 'admin'::public.app_role)
       OR public.has_role(auth.uid(), 'manager'::public.app_role)) THEN
    RAISE EXCEPTION 'rejeicao de motorista exige papel admin ou manager'
      USING ERRCODE = '42501';
  END IF;
  UPDATE public.driver_approval_queue
     SET status = 'REJECTED', reviewed_at = now(), reviewed_by = auth.uid(),
         decision_notes = COALESCE(p_notes, 'Rejeitado manualmente')
   WHERE id = p_approval_id AND status = 'PENDING'
  RETURNING driver_id INTO v_driver_id;
  IF v_driver_id IS NULL THEN
    RETURN false;
  END IF;
  UPDATE public.drivers SET status = 'BLOCKED'
   WHERE id = v_driver_id AND status = 'PENDING_APPROVAL';
  GET DIAGNOSTICS v_linhas = ROW_COUNT;
  IF v_linhas = 0 THEN
    RAISE EXCEPTION 'motorista nao esta mais aguardando aprovacao' USING ERRCODE = 'P0001';
  END IF;
  RETURN true;
END;
$f$;
REVOKE ALL ON FUNCTION public.rejeitar_motorista_da_fila(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rejeitar_motorista_da_fila(uuid, text) TO authenticated, service_role;

CREATE FUNCTION public.classificar_motorista_da_fila(p_approval_id uuid, p_queue_status public.approval_status, p_driver_status public.driver_status, p_risk_level text, p_risk_score numeric, p_notes text, p_blacklist_reason text, p_whitelisted boolean)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $f$
DECLARE
  v_driver_id uuid;
  v_linhas integer;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'classificacao exige usuario autenticado' USING ERRCODE = '42501';
  END IF;
  IF NOT (public.has_role(auth.uid(), 'admin'::public.app_role)
       OR public.has_role(auth.uid(), 'manager'::public.app_role)) THEN
    RAISE EXCEPTION 'classificacao de motorista exige papel admin ou manager'
      USING ERRCODE = '42501';
  END IF;
  UPDATE public.driver_approval_queue
     SET status = p_queue_status, reviewed_at = now(), reviewed_by = auth.uid(),
         decision_notes = p_notes
   WHERE id = p_approval_id AND status = 'PENDING'
  RETURNING driver_id INTO v_driver_id;
  IF v_driver_id IS NULL THEN
    RETURN false;
  END IF;
  UPDATE public.drivers
     SET status = p_driver_status, whitelisted = p_whitelisted, blacklisted = NOT p_whitelisted,
         risk_level = p_risk_level, risk_score = p_risk_score, blacklist_reason = p_blacklist_reason
   WHERE id = v_driver_id AND status = 'PENDING_APPROVAL';
  GET DIAGNOSTICS v_linhas = ROW_COUNT;
  IF v_linhas = 0 THEN
    RAISE EXCEPTION 'motorista nao esta mais aguardando aprovacao' USING ERRCODE = 'P0001';
  END IF;
  RETURN true;
END;
$f$;
REVOKE ALL ON FUNCTION public.classificar_motorista_da_fila(uuid, public.approval_status, public.driver_status, text, numeric, text, text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.classificar_motorista_da_fila(uuid, public.approval_status, public.driver_status, text, numeric, text, text, boolean) TO authenticated, service_role;

-- Policies de escrita como em producao (so as de escrita; leitura nao muda o resultado).
ALTER TABLE public.lalamove_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.drivers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.driver_approval_queue ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messaging_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lalamove_status_history ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.lalamove_orders, public.drivers, public.driver_approval_queue, public.permissions, public.messaging_settings TO authenticated;
GRANT ALL ON public.lalamove_orders, public.drivers, public.driver_approval_queue, public.permissions, public.messaging_settings, public.lalamove_status_history, public.pedido_telefones_digitados TO service_role;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO service_role;

CREATE POLICY "Operators can update orders" ON public.lalamove_orders FOR UPDATE TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator'))
WITH CHECK ((public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator')) AND public.current_aal2());
CREATE POLICY "Operators can view orders" ON public.lalamove_orders FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator') OR public.has_role(auth.uid(), 'viewer'));

CREATE POLICY "Managers can insert drivers" ON public.drivers FOR INSERT TO authenticated
WITH CHECK ((public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')) AND public.current_aal2());
CREATE POLICY "Managers can update drivers" ON public.drivers FOR UPDATE TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager'))
WITH CHECK ((public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')) AND public.current_aal2());
CREATE POLICY "Admins managers can view all drivers" ON public.drivers FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager'));

CREATE POLICY "Managers can update approvals" ON public.driver_approval_queue FOR UPDATE TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager'));
CREATE POLICY "Authorized roles can view approvals" ON public.driver_approval_queue FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager'));

CREATE POLICY "Admins can update permissions" ON public.permissions FOR UPDATE TO authenticated
USING (public.has_role(auth.uid(), 'admin') AND public.current_aal2())
WITH CHECK (public.has_role(auth.uid(), 'admin') AND public.current_aal2());
CREATE POLICY "Admins can insert permissions" ON public.permissions FOR INSERT TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin') AND public.current_aal2());
CREATE POLICY "Admins can delete permissions" ON public.permissions FOR DELETE TO authenticated
USING (public.has_role(auth.uid(), 'admin') AND public.current_aal2());
CREATE POLICY "Authorized roles can view permissions" ON public.permissions FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager'));

CREATE POLICY "admin edita configuracao de mensageria" ON public.messaging_settings FOR ALL TO authenticated
USING (public.has_role(auth.uid(), 'admin') AND public.current_aal2())
WITH CHECK (public.has_role(auth.uid(), 'admin') AND public.current_aal2());
CREATE POLICY "equipe le configuracao de mensageria" ON public.messaging_settings FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator'));

-- Dados de partida.
INSERT INTO public.lalamove_orders (id, status, total_cost, customer_phone) VALUES
  ('00000000-0000-0000-0000-00000000a001', 'ASSIGNING_DRIVER', 100, '11988887777');
INSERT INTO public.pedido_telefones_digitados (order_id, papel, telefone) VALUES
  ('00000000-0000-0000-0000-00000000a001', 'entrega', '11988887777');
INSERT INTO public.drivers (id, name) VALUES
  ('00000000-0000-0000-0000-00000000d001', 'Motorista Um'),
  ('00000000-0000-0000-0000-00000000d002', 'Motorista Dois'),
  ('00000000-0000-0000-0000-00000000d003', 'Motorista Tres');
INSERT INTO public.driver_approval_queue (id, driver_id, status) VALUES
  ('00000000-0000-0000-0000-00000000f001', '00000000-0000-0000-0000-00000000d001', 'PENDING'),
  ('00000000-0000-0000-0000-00000000f002', '00000000-0000-0000-0000-00000000d002', 'PENDING'),
  ('00000000-0000-0000-0000-00000000f003', '00000000-0000-0000-0000-00000000d003', 'PENDING');
INSERT INTO public.permissions (id, role, resource, action, allowed) VALUES
  ('00000000-0000-0000-0000-0000000000b1', 'operator', 'orders', 'edit', false);
INSERT INTO public.messaging_settings (id, auto_notify_supplier) VALUES
  ('00000000-0000-0000-0000-0000000000c1', false);
