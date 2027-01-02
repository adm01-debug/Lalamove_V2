CREATE OR REPLACE FUNCTION public.promo_corrida_do_loggi_vincular(p_loggi_corrida_id text, p_lalamove_order_id uuid)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_id text := nullif(btrim(coalesce(p_loggi_corrida_id, '')), '');
  v_atual uuid;
begin
  if v_id is null or p_lalamove_order_id is null then
    raise exception 'vinculo_incompleto' using errcode = '22023';
  end if;
  if exists (select 1 from public.promo_corrida_do_loggi c
              where c.lalamove_order_id = p_lalamove_order_id and c.loggi_corrida_id <> v_id) then
    raise exception 'corrida_ja_vinculada: pedido % ja atende outra corrida', p_lalamove_order_id using errcode = '23505';
  end if;
  -- Segundo pedido para a mesma corrida: responder 'vinculada' deixava o pedido
  -- novo solto (risco de duas corridas pagas). Recusa com o pedido que ja esta la.
  -- (Fora do bloco de excecao: o `exception` no fim absorveria o unique_violation.)
  select c.lalamove_order_id into v_atual
    from public.promo_corrida_do_loggi c where c.loggi_corrida_id = v_id;
  if v_atual is not null and v_atual <> p_lalamove_order_id then
    raise exception 'corrida_ja_vinculada: corrida % ja tem o pedido %', v_id, v_atual using errcode = '23505';
  end if;
  begin
    insert into public.promo_corrida_do_loggi (loggi_corrida_id, lalamove_order_id, criada_por)
    values (v_id, p_lalamove_order_id, 'corrida')
    on conflict (loggi_corrida_id) do update
      set lalamove_order_id = coalesce(public.promo_corrida_do_loggi.lalamove_order_id, excluded.lalamove_order_id),
          atualizada_em = now(),
          ultimo_erro = null
      returning public.promo_corrida_do_loggi.lalamove_order_id into v_atual;
  exception when unique_violation then
    -- Disparo simultaneo: o outro pedido chegou primeiro. Devolve o erro de recusa.
    select c.lalamove_order_id into v_atual
      from public.promo_corrida_do_loggi c where c.loggi_corrida_id = v_id;
    raise exception 'corrida_ja_vinculada: corrida % ja tem o pedido %', v_id, v_atual using errcode = '23505';
  end;
  -- Disparo simultaneo na mesma corrida: o outro pedido gravou primeiro e o
  -- `do update` manteve o dele. Quem chegou depois recebe a recusa, nao 'vinculada'.
  if v_atual is distinct from p_lalamove_order_id then
    raise exception 'corrida_ja_vinculada: corrida % ja tem o pedido %', v_id, v_atual using errcode = '23505';
  end if;
  return 'vinculada';
end;
$function$
