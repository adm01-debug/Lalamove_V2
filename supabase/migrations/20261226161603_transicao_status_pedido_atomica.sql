-- Transicao de status do pedido (webhook) e linha do historico na mesma transacao.
--
-- Antes o `lalamove-webhook` fazia o UPDATE em `lalamove_orders` e o INSERT em
-- `lalamove_status_history` em duas requisicoes: falha na segunda deixava o pedido
-- em um status sem registro. A edge chama esta funcao e, enquanto ela nao existir
-- (PGRST202), continua gravando do jeito antigo.
--
-- `p_status_esperado` e o guarda de concorrencia: so grava se o pedido ainda esta
-- no status que a edge leu. Devolve false (sem historico) quando outra entrega
-- passou na frente.
--
-- REVERTER:
--   DROP FUNCTION IF EXISTS public.aplicar_transicao_status_pedido(uuid, text, text, text, text, jsonb);

CREATE OR REPLACE FUNCTION public.aplicar_transicao_status_pedido(
  p_order_id        uuid,
  p_status_esperado text,
  p_novo_status     text,
  p_lalamove_status text,
  p_change_reason   text,
  p_metadata        jsonb
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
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
$fn$;

REVOKE ALL ON FUNCTION public.aplicar_transicao_status_pedido(uuid, text, text, text, text, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.aplicar_transicao_status_pedido(uuid, text, text, text, text, jsonb) TO service_role;

COMMENT ON FUNCTION public.aplicar_transicao_status_pedido(uuid, text, text, text, text, jsonb) IS
  'Grava status do pedido e historico na mesma transacao; false = pedido ja nao estava no status esperado.';
