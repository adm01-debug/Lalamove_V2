CREATE OR REPLACE FUNCTION public.promo_corrida_do_loggi_receber(p_ids jsonb, p_dados jsonb, p_evento_id uuid DEFAULT NULL::uuid)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_id        text := nullif(btrim(coalesce(p_ids ->> 'loggi_corrida_id', '')), '');
  v_tipo      text := nullif(btrim(coalesce(p_dados ->> 'tipo', '')), '');
  v_paradas   jsonb := p_dados -> 'paradas';
  v_max       numeric;
begin
  if v_id is null then
    raise exception 'corrida_sem_id: corrida.solicitada sem loggi_corrida_id' using errcode = '22023';
  end if;
  if v_tipo is not null and v_tipo not in ('coleta','entrega','devolucao','transferencia') then
    raise exception 'corrida_tipo_invalido: %', v_tipo using errcode = '22023';
  end if;
  if v_paradas is null or jsonb_typeof(v_paradas) <> 'array' or jsonb_array_length(v_paradas) < 2 then
    raise exception 'corrida_sem_paradas: corrida % precisa de coleta e entrega', v_id using errcode = '22023';
  end if;
  -- Valor ilegivel ('150,00', 'abc') era descartado sem aviso e a corrida ficava sem teto.
  begin
    v_max := nullif(p_dados ->> 'valor_maximo', '')::numeric;
  exception when others then
    raise exception 'corrida_valor_ilegivel: corrida % recebeu valor_maximo %', v_id, p_dados ->> 'valor_maximo'
      using errcode = '22023';
  end;
  -- 'NaN' passa pela conversao; negativo, zero e NaN sao teto invalido.
  if v_max is not null and not (v_max > 0 and v_max <> 'NaN'::numeric) then
    raise exception 'corrida_valor_invalido: corrida % recebeu valor_maximo %', v_id, v_max using errcode = '22023';
  end if;

  insert into public.promo_corrida_do_loggi (
    loggi_corrida_id, loggi_coleta_id, loggi_entrega_id, champions_pedido_id,
    tipo, valor_maximo, pedida_pelo_evento, criada_por
  ) values (
    v_id,
    nullif(btrim(coalesce(p_ids ->> 'loggi_coleta_id', '')), ''),
    nullif(btrim(coalesce(p_ids ->> 'loggi_entrega_id', '')), ''),
    nullif(btrim(coalesce(p_ids ->> 'champions_pedido_id', '')), ''),
    v_tipo, v_max, p_evento_id, 'evento'
  )
  on conflict (loggi_corrida_id) do update
    set loggi_coleta_id    = coalesce(public.promo_corrida_do_loggi.loggi_coleta_id, excluded.loggi_coleta_id),
        loggi_entrega_id   = coalesce(public.promo_corrida_do_loggi.loggi_entrega_id, excluded.loggi_entrega_id),
        champions_pedido_id = coalesce(public.promo_corrida_do_loggi.champions_pedido_id, excluded.champions_pedido_id),
        tipo               = coalesce(public.promo_corrida_do_loggi.tipo, excluded.tipo),
        valor_maximo       = coalesce(public.promo_corrida_do_loggi.valor_maximo, excluded.valor_maximo),
        atualizada_em      = now();

  return case when exists (select 1 from public.promo_corrida_do_loggi c
                            where c.loggi_corrida_id = v_id and c.lalamove_order_id is not null)
              then 'ja_vinculada' else 'recebida' end;
exception when unique_violation then
  -- Dado o mesmo id, so sobra a disputa pelo lalamove_order_id (nao passado aqui).
  raise exception 'corrida_duplicada: %', v_id using errcode = '23505';
end;
$function$
