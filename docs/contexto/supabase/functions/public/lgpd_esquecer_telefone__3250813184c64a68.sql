CREATE OR REPLACE FUNCTION public.lgpd_esquecer_telefone(p_phone text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_norm  text;
  v_msgs  int := 0;
  v_opts  int := 0;
BEGIN
  v_norm := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
  IF length(v_norm) < 10 THEN
    RAISE EXCEPTION 'telefone invalido: informe DDD + numero';
  END IF;

  UPDATE public.notification_messages
     SET recipient_phone = NULL,
         body_preview    = NULL,
         metadata        = metadata || jsonb_build_object(
                             'lgpd_esquecido', true,
                             'lgpd_em', now()
                           )
   WHERE regexp_replace(coalesce(recipient_phone, ''), '\D', '', 'g') = v_norm;
  GET DIAGNOSTICS v_msgs = ROW_COUNT;

  UPDATE public.notification_optouts
     SET reason = 'pedido LGPD do titular (mantido para nao voltar a enviar)'
   WHERE regexp_replace(coalesce(phone, ''), '\D', '', 'g') = v_norm;
  GET DIAGNOSTICS v_opts = ROW_COUNT;

  RETURN jsonb_build_object(
    'telefone', v_norm,
    'mensagens_anonimizadas', v_msgs,
    'optouts_mantidos', v_opts
  );
END;
$function$
