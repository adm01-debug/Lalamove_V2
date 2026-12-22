-- Referencia da cotacao ao pedido ---------------------------------------------
-- O F01 (n8n) grava a cotacao pela edge `lalamove-api`, que so persiste
-- `quotation_id`, stops, preco e `service_type`. Os telefones de coleta e
-- entrega sao usados pelo F02 (action `order`, que exige E.164 em
-- `sender.phone`/`recipients[].phone`) e nao tem coluna em `lalamove_quotations`.
-- Antes esse dado vivia no item do SPA 1690 do Bitrix24, descomissionado.
--
-- O F01 chama a RPC `lalamove_api_gravar_cotacao_ref` (service_role) logo apos
-- cotar; o F02 le a tabela por `quotation_id` (ou por `pedido_referencia`, o
-- numero do pedido no Promo Gifts). Sem esta tabela o fluxo de pedido perde os
-- telefones — por isso ela nasce com GRANT + RLS + policy na mesma migration.

CREATE TABLE IF NOT EXISTS public.lalamove_cotacao_ref (
  quotation_id text PRIMARY KEY,
  pedido_referencia text,
  tel_coleta text,
  tel_entrega text,
  service_type text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.lalamove_cotacao_ref IS
  'Dados da cotacao que a Lalamove nao devolve e que o pedido precisa (telefones E.164 e referencia do pedido no Promo Gifts). Gravada pelo F01 do n8n pela RPC lalamove_api_gravar_cotacao_ref.';

CREATE INDEX IF NOT EXISTS lalamove_cotacao_ref_pedido_idx
  ON public.lalamove_cotacao_ref (pedido_referencia);

ALTER TABLE public.lalamove_cotacao_ref ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.lalamove_cotacao_ref FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.lalamove_cotacao_ref TO service_role;

-- Operacao (viewer em diante) enxerga a referencia pela API, nunca por anon.
DROP POLICY IF EXISTS "lalamove_cotacao_ref_leitura_autenticada" ON public.lalamove_cotacao_ref;
CREATE POLICY "lalamove_cotacao_ref_leitura_autenticada"
  ON public.lalamove_cotacao_ref
  FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'viewer'));

-- RPC de gravacao: upsert idempotente, service_role apenas.
CREATE OR REPLACE FUNCTION public.lalamove_api_gravar_cotacao_ref(
  p_quotation_id text,
  p_pedido_referencia text DEFAULT NULL,
  p_tel_coleta text DEFAULT NULL,
  p_tel_entrega text DEFAULT NULL,
  p_service_type text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF p_quotation_id IS NULL OR btrim(p_quotation_id) = '' THEN
    RAISE EXCEPTION 'p_quotation_id obrigatorio' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.lalamove_cotacao_ref AS t (
    quotation_id, pedido_referencia, tel_coleta, tel_entrega, service_type, updated_at
  ) VALUES (
    btrim(p_quotation_id),
    nullif(btrim(coalesce(p_pedido_referencia, '')), ''),
    nullif(btrim(coalesce(p_tel_coleta, '')), ''),
    nullif(btrim(coalesce(p_tel_entrega, '')), ''),
    nullif(btrim(coalesce(p_service_type, '')), ''),
    now()
  )
  ON CONFLICT (quotation_id) DO UPDATE SET
    pedido_referencia = coalesce(EXCLUDED.pedido_referencia, t.pedido_referencia),
    tel_coleta        = coalesce(EXCLUDED.tel_coleta, t.tel_coleta),
    tel_entrega       = coalesce(EXCLUDED.tel_entrega, t.tel_entrega),
    service_type      = coalesce(EXCLUDED.service_type, t.service_type),
    updated_at        = now();

  RETURN jsonb_build_object('ok', true, 'quotation_id', btrim(p_quotation_id));
END;
$$;

COMMENT ON FUNCTION public.lalamove_api_gravar_cotacao_ref(text, text, text, text, text) IS
  'Upsert da referencia da cotacao (telefones, pedido do Promo Gifts). Chamada pelo F01 do n8n com service_role.';

REVOKE ALL ON FUNCTION public.lalamove_api_gravar_cotacao_ref(text, text, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.lalamove_api_gravar_cotacao_ref(text, text, text, text, text) TO service_role;