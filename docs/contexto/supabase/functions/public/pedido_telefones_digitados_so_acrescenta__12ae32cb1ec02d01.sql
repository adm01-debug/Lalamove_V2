CREATE OR REPLACE FUNCTION public.pedido_telefones_digitados_so_acrescenta()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
BEGIN
  RAISE EXCEPTION 'telefone_digitado_nao_se_apaga' USING ERRCODE = '42501';
END;
$function$
