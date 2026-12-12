-- Etapa 131 do plano de mensageria: a aba "Comunicacao" do pedido passa a
-- mostrar QUEM disparou a mensagem manual.
--
-- Por que uma funcao e nao uma policy de leitura em `auth.users`: o ledger ja
-- guarda `metadata.operator_id`, mas nao existe tabela de perfil publico, e
-- liberar `auth.users` (ou uma policy que leia dela) para `authenticated`
-- exporia e-mail de todo mundo a qualquer operador. Aqui o operador informa os
-- ids que ja estao na conversa do pedido que ele pode ver, e recebe apenas
-- nome/e-mail desses ids. Papel exigido igual ao da policy de leitura do
-- proprio ledger.

CREATE OR REPLACE FUNCTION public.listar_operadores_mensagem(p_ids uuid[])
RETURNS TABLE (id uuid, nome text, email text)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
BEGIN
  IF NOT (
    public.has_role(auth.uid(), 'operator'::public.app_role)
    OR public.has_role(auth.uid(), 'manager'::public.app_role)
    OR public.has_role(auth.uid(), 'admin'::public.app_role)
  ) THEN
    RETURN;
  END IF;

  RETURN QUERY
  WITH alvo AS (
    SELECT DISTINCT u AS id
    FROM unnest(COALESCE(p_ids, ARRAY[]::uuid[])) AS u
    LIMIT 50
  )
  SELECT alvo.id,
         COALESCE(NULLIF(c.nome_social, ''), c.nome) AS nome,
         COALESCE(c.email, au.email)                  AS email
  FROM alvo
  LEFT JOIN auth.users au ON au.id = alvo.id
  LEFT JOIN LATERAL (
    SELECT ec.nome, ec.nome_social, ec.email
    FROM public.ext_colaboradores ec
    WHERE ec.email IS NOT NULL
      AND au.email IS NOT NULL
      AND lower(ec.email) = lower(au.email)
    ORDER BY ec.data_demissao NULLS FIRST
    LIMIT 1
  ) AS c ON true;
END;
$fn$;

COMMENT ON FUNCTION public.listar_operadores_mensagem(uuid[]) IS
  'Etapa 131: traduz metadata.operator_id do ledger de mensagens em nome legivel para a aba Comunicacao do pedido. So responde a operator/manager/admin.';

REVOKE ALL ON FUNCTION public.listar_operadores_mensagem(uuid[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.listar_operadores_mensagem(uuid[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.listar_operadores_mensagem(uuid[]) TO service_role;