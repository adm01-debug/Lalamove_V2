CREATE OR REPLACE FUNCTION public.mascarar_telefones_json(p_valor jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 IMMUTABLE PARALLEL SAFE
 SET search_path TO ''
AS $function$
DECLARE
  mascarado text;
BEGIN
  IF jsonb_typeof(p_valor) = 'object' THEN
    RETURN (SELECT COALESCE(jsonb_object_agg(e.chave, CASE
              WHEN e.chave ~* '(phone|telefone|celular|whats)' AND jsonb_typeof(e.valor) IN ('string', 'number')
              THEN to_jsonb('***RESTRITO***'::text) ELSE public.mascarar_telefones_json(e.valor) END), '{}'::jsonb)
       FROM jsonb_each(p_valor) e(chave, valor));
  END IF;
  IF jsonb_typeof(p_valor) = 'array' THEN
    RETURN (SELECT COALESCE(jsonb_agg(public.mascarar_telefones_json(e.valor) ORDER BY e.n), '[]'::jsonb)
       FROM jsonb_array_elements(p_valor) WITH ORDINALITY e(valor, n));
  END IF;
  IF jsonb_typeof(p_valor) = 'string' THEN
    RETURN to_jsonb(public.mascarar_telefones(p_valor #>> '{}'));
  END IF;
  -- Numero sozinho no json: vira texto, passa pela mascara e volta como texto mascarado.
  IF jsonb_typeof(p_valor) = 'number' THEN
    mascarado := public.mascarar_telefones(p_valor #>> '{}');
    IF mascarado = (p_valor #>> '{}') THEN
      RETURN p_valor;
    END IF;
    RETURN to_jsonb(mascarado);
  END IF;
  RETURN p_valor;
END;
$function$
