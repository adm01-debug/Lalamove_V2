CREATE OR REPLACE FUNCTION public.lalamove_api_gravar_cotacao_ref(p_quotation_id text, p_pedido_referencia text DEFAULT NULL::text, p_tel_coleta text DEFAULT NULL::text, p_tel_entrega text DEFAULT NULL::text, p_service_type text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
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
$function$
