-- Item 858 da auditoria de 14/12: aprovar/rejeitar motorista so exigia "usuario
-- autenticado". A rota /approvals pede papel `manager` no App.tsx:190, mas quem
-- chamasse a RPC direto (PostgREST, script, conta sem papel nenhum) aprovava ou
-- rejeitava motorista — decisao que mexe em quem pode dirigir pela empresa.
--
-- Agora a RPC exige admin ou manager, o mesmo par que a tela ja exibe. Viewer e
-- operator recebem o mesmo erro de permissao da RLS (42501), que o
-- useApprovalActions ja converte em mensagem na tela.

CREATE OR REPLACE FUNCTION public.exigir_papel_de_aprovacao()
RETURNS void
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'aprovacao exige usuario autenticado' USING ERRCODE = '42501';
  END IF;
  IF NOT (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    OR public.has_role(auth.uid(), 'manager'::public.app_role)
  ) THEN
    RAISE EXCEPTION 'aprovacao de motorista exige papel admin ou manager' USING ERRCODE = '42501';
  END IF;
END;
$fn$;

REVOKE ALL ON FUNCTION public.exigir_papel_de_aprovacao() FROM PUBLIC, anon, authenticated;

-- Os corpos originais ficam em 20261208090000_aprovacao_motorista_transacional.sql;
-- aqui so a guarda de papel muda, chamada antes de qualquer escrita.
CREATE OR REPLACE FUNCTION public.aprovar_motorista_da_fila(
  p_approval_id uuid,
  p_notes text DEFAULT NULL
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_driver_id uuid;
BEGIN
  PERFORM public.exigir_papel_de_aprovacao();
  RETURN public._aprovar_motorista_da_fila(p_approval_id, p_notes);
END;
$$;
