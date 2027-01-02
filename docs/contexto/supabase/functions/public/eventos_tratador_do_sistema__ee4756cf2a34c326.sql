CREATE OR REPLACE FUNCTION public.eventos_tratador_do_sistema(p_evento_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  i      public.evento_inbox%rowtype;
  v_erro text;
  v_ret  jsonb;
begin
  select * into i from public.evento_inbox where evento_id = p_evento_id;
  if not found then
    return jsonb_build_object('sem_tratador', true);
  end if;

  if i.tipo = 'corrida.solicitada' then
    -- Erro de validacao da corrida: o tratador devolve `falha` (nao relanca), e quem
    -- chama o registra fora do bloco onde o erro aconteceu. O `raise` no mesmo bloco
    -- desfazia o evento_inbox_erros e o ultimo_erro que tinham sido gravados ali.
    -- O processador (evento_inbox_processar) fecha o evento quando o tratador retorna,
    -- entao ele so carimba processado_em quando o tratador tambem nao deixou falha.
    begin
      return jsonb_build_object('resultado',
        public.promo_corrida_do_loggi_receber(i.ids, i.dados, i.evento_id));
    exception when others then
      v_erro := left(SQLERRM, 2000);
      return jsonb_build_object('falha', v_erro);
    end;
  end if;

  -- Resto dos tipos: quem responde e o tratador dos alertas (20270110025000).
  -- Sem ele, o evento fica como sem tratador, que e o certo para tipo de outro sistema.
  -- Chamada dinamica: sem a funcao nao ha erro em tempo de execucao, nem no plano
  -- do `select` anterior, e o evento fica para o reprocessamento.
  if to_regprocedure('public.eventos_tratador_dos_alertas(uuid)') is null then
    return jsonb_build_object('sem_tratador', true);
  end if;
  execute 'select public.eventos_tratador_dos_alertas($1)' into v_ret using p_evento_id;
  if v_ret is not null and jsonb_typeof(v_ret) = 'object' and coalesce(v_ret ->> 'sem_tratador', '') = 'true' then
    return jsonb_build_object('sem_tratador', true);
  end if;
  return jsonb_build_object('resultado', v_ret, 'tratado_por', 'alertas');
end;
$function$
