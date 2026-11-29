-- Cofre das chaves que so existiam como secret da edge. `RESEND_API_KEY` nao
-- existia em producao e tornava o alerta de novo dispositivo um 500 silencioso.
CREATE TABLE IF NOT EXISTS public.edge_secrets (
  name text PRIMARY KEY,
  value text NOT NULL DEFAULT '',
  description text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.edge_secrets ENABLE ROW LEVEL SECURITY;

-- Nenhuma policy de SELECT: o valor so e lido por SECURITY DEFINER / service_role.
REVOKE ALL ON public.edge_secrets FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.edge_secrets TO service_role;

CREATE OR REPLACE FUNCTION public.edge_secret(p_name text)
RETURNS text
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT value FROM public.edge_secrets WHERE name = p_name;
$$;

REVOKE ALL ON FUNCTION public.edge_secret(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.edge_secret(text) TO service_role;

INSERT INTO public.edge_secrets (name, description)
VALUES ('RESEND_API_KEY', 'Chave do Resend usada por new-device-alert e demais alertas por e-mail')
ON CONFLICT (name) DO NOTHING;

-- Status do envio por e-mail visivel ao administrador: sem isso o alerta pode
-- falhar para sempre sem ninguem perceber.
CREATE OR REPLACE FUNCTION public.alertas_email_sem_chave()
RETURNS TABLE (chave text, configurada boolean)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT s.name AS chave, coalesce(length(btrim(s.value)), 0) > 0 AS configurada
  FROM public.edge_secrets s
  WHERE s.name = 'RESEND_API_KEY';
$$;

REVOKE ALL ON FUNCTION public.alertas_email_sem_chave() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.alertas_email_sem_chave() TO authenticated, service_role;