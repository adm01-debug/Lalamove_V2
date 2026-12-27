-- O telefone digitado num pedido fica guardado para sempre.
--
-- Decisao do dono (27/12/2026): quem recebe e nao e cliente (portaria, local de evento)
-- pode ter o telefone digitado so naquele pedido, sem cadastro, "mas nao pode sumir nunca".
-- Os campos do pedido e da parada continuam mostrando o numero atual; editar o pedido
-- troca ou esvazia esses campos. Esta tabela guarda cada numero que passou por eles: o
-- banco preenche sozinho, por qualquer porta, e nada a altera nem apaga.
--
-- Pedido com telefone guardado nao pode ser excluido (nenhuma tela exclui pedido).
-- Leitura: administrador e gerente, com segundo fator, como nos cadastros externos.
-- Rodar de novo da o mesmo resultado. Volta: supabase/rollbacks/, mesmo nome.

CREATE TABLE IF NOT EXISTS public.pedido_telefones_digitados (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id uuid NOT NULL REFERENCES public.lalamove_orders(id) ON DELETE RESTRICT,
  papel text NOT NULL CHECK (papel IN ('coleta', 'entrega', 'parada')),
  stop_index integer CHECK ((papel = 'parada') = (stop_index IS NOT NULL)),
  nome text,
  telefone text NOT NULL CHECK (btrim(telefone) <> ''),
  origem text NOT NULL DEFAULT 'digitado' CHECK (origem = 'digitado'),
  informado_por uuid,
  informado_em timestamptz NOT NULL DEFAULT now()
);
COMMENT ON TABLE public.pedido_telefones_digitados IS
  'Todo telefone digitado em pedido ou parada, na ordem em que foi informado. So acrescenta: ver 20270110009500.';
CREATE INDEX IF NOT EXISTS pedido_telefones_digitados_por_pedido
  ON public.pedido_telefones_digitados (order_id, papel, stop_index, id DESC);

ALTER TABLE public.pedido_telefones_digitados ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Telefones digitados: administrador e gerente leem" ON public.pedido_telefones_digitados;
CREATE POLICY "Telefones digitados: administrador e gerente leem"
  ON public.pedido_telefones_digitados FOR SELECT TO authenticated
  USING ((SELECT public.current_aal2())
         AND (public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
              OR public.has_role((SELECT auth.uid()), 'manager'::public.app_role)));
REVOKE ALL ON public.pedido_telefones_digitados FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.pedido_telefones_digitados TO authenticated, service_role;

-- Nem a chave de servico altera ou apaga.
CREATE OR REPLACE FUNCTION public.pedido_telefones_digitados_so_acrescenta()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  RAISE EXCEPTION 'telefone_digitado_nao_se_apaga' USING ERRCODE = '42501';
END;
$$;
DROP TRIGGER IF EXISTS so_acrescenta ON public.pedido_telefones_digitados;
CREATE TRIGGER so_acrescenta BEFORE UPDATE OR DELETE ON public.pedido_telefones_digitados
  FOR EACH ROW EXECUTE FUNCTION public.pedido_telefones_digitados_so_acrescenta();
DROP TRIGGER IF EXISTS so_acrescenta_truncate ON public.pedido_telefones_digitados;
CREATE TRIGGER so_acrescenta_truncate BEFORE TRUNCATE ON public.pedido_telefones_digitados
  FOR EACH STATEMENT EXECUTE FUNCTION public.pedido_telefones_digitados_so_acrescenta();

-- Guarda o numero se ele for novo naquele lugar do pedido. Numero mascarado (com '*')
-- nao e telefone: e o que a tela mostra a quem nao pode ver.
CREATE OR REPLACE FUNCTION public.guardar_telefone_digitado(
  p_order_id uuid, p_papel text, p_stop_index integer, p_nome text, p_telefone text
) RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  INSERT INTO public.pedido_telefones_digitados (order_id, papel, stop_index, nome, telefone, informado_por)
  SELECT p_order_id, p_papel, p_stop_index, nullif(btrim(p_nome), ''), btrim(p_telefone), auth.uid()
   WHERE nullif(btrim(p_telefone), '') IS NOT NULL
     AND position('*' IN p_telefone) = 0
     AND btrim(p_telefone) IS DISTINCT FROM (
       SELECT t.telefone FROM public.pedido_telefones_digitados t
        WHERE t.order_id = p_order_id AND t.papel = p_papel
          AND t.stop_index IS NOT DISTINCT FROM p_stop_index
        ORDER BY t.id DESC LIMIT 1);
$$;
REVOKE ALL ON FUNCTION public.guardar_telefone_digitado(uuid, text, integer, text, text) FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.guardar_telefones_do_pedido()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF TG_TABLE_NAME = 'lalamove_orders' THEN
    PERFORM public.guardar_telefone_digitado(NEW.id, 'coleta', NULL, NEW.pickup_contact_name, NEW.pickup_contact_phone);
    PERFORM public.guardar_telefone_digitado(NEW.id, 'entrega', NULL, NEW.customer_name, NEW.customer_phone);
  ELSE
    PERFORM public.guardar_telefone_digitado(NEW.order_id, 'parada', NEW.stop_index, NEW.contact_name, NEW.contact_phone);
  END IF;
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.guardar_telefones_do_pedido() FROM PUBLIC, anon, authenticated, service_role;

DROP TRIGGER IF EXISTS guardar_telefones_do_pedido ON public.lalamove_orders;
CREATE TRIGGER guardar_telefones_do_pedido
  AFTER INSERT OR UPDATE OF customer_phone, pickup_contact_phone ON public.lalamove_orders
  FOR EACH ROW EXECUTE FUNCTION public.guardar_telefones_do_pedido();
DROP TRIGGER IF EXISTS guardar_telefones_do_pedido ON public.lalamove_stops;
CREATE TRIGGER guardar_telefones_do_pedido
  AFTER INSERT OR UPDATE OF contact_phone ON public.lalamove_stops
  FOR EACH ROW EXECUTE FUNCTION public.guardar_telefones_do_pedido();

-- Os que ja existem.
DO $$
BEGIN
  PERFORM public.guardar_telefone_digitado(o.id, 'coleta', NULL, o.pickup_contact_name, o.pickup_contact_phone),
          public.guardar_telefone_digitado(o.id, 'entrega', NULL, o.customer_name, o.customer_phone)
     FROM public.lalamove_orders o;
  PERFORM public.guardar_telefone_digitado(s.order_id, 'parada', s.stop_index, s.contact_name, s.contact_phone)
     FROM public.lalamove_stops s;
END;
$$;
