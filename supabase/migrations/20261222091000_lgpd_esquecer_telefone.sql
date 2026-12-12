-- Etapa 142 do plano de mensageria: exclusao a pedido do titular (LGPD art. 18).
--
-- O que sai: o telefone e o texto das mensagens (`notification_messages`), porque
-- identificam o titular. O que fica: a linha de `notification_optouts`, que e
-- justamente a prova de que o pedido foi atendido — apagar ela faria o motorista
-- voltar a receber aviso, o oposto do que ele pediu.
--
-- `security definer` com `search_path` fixo e execucao restrita a `service_role`:
-- a funcao mexe em dado de terceiro e nao pode ficar exposta ao cliente.
CREATE OR REPLACE FUNCTION public.lgpd_esquecer_telefone(p_phone text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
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
$$;

COMMENT ON FUNCTION public.lgpd_esquecer_telefone(text) IS
  'Etapa 142: apaga telefone e texto das mensagens do titular e mantem o opt-out. Somente service_role.';

REVOKE ALL ON FUNCTION public.lgpd_esquecer_telefone(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.lgpd_esquecer_telefone(text) TO service_role;
