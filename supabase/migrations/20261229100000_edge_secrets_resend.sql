-- Trabalho parcial da PR #495, item (b): a chave do Resend existia so como
-- secret da edge. Sem ela `new-device-alert` responde 503 e o alerta de login
-- em dispositivo novo nao sai -- e ninguem percebe. Este cofre guarda a chave e
-- a RPC `alertas_email_sem_chave()` deixa o painel de Seguranca mostrar o estado.
CREATE TABLE IF NOT EXISTS public.edge_secrets (
  name text PRIMARY KEY,
  value text NOT NULL DEFAULT '',
  description text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.edge_secrets IS
  'Cofre de chaves de servico lido por edges e por RPC SECURITY DEFINER. Sem policy de SELECT: o valor nunca vai ao navegador.';

ALTER TABLE public.edge_secrets ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.edge_secrets FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.edge_secrets TO service_role;

-- Le o valor. Só o service_role (a edge) enxerga -- authenticated recebe
-- permission denied, verificado no Postgres descartavel.
CREATE OR REPLACE FUNCTION public.edge_secret(p_name text)
RETURNS text
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT s.value FROM public.edge_secrets s WHERE s.name = p_name;
$$;

REVOKE ALL ON FUNCTION public.edge_secret(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.edge_secret(text) TO service_role;

INSERT INTO public.edge_secrets (name, description)
VALUES ('RESEND_API_KEY', 'Chave do Resend usada por new-device-alert e demais alertas por e-mail')
ON CONFLICT (name) DO NOTHING;

-- Estado (nunca o valor) visivel ao administrador: sem isso o envio de e-mail
-- pode falhar para sempre sem ninguem ver.
CREATE OR REPLACE FUNCTION public.alertas_email_sem_chave()
RETURNS TABLE (chave text, configurada boolean)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT s.name AS chave, length(btrim(coalesce(s.value, ''))) > 0 AS configurada
  FROM public.edge_secrets s
  WHERE s.name = 'RESEND_API_KEY';
$$;

REVOKE ALL ON FUNCTION public.alertas_email_sem_chave() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.alertas_email_sem_chave() TO authenticated, service_role;