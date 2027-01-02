CREATE OR REPLACE FUNCTION public.promo_corrida_do_loggi_motorista(p_lalamove_order_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_driver uuid;
  v_nome   text;
  v_placa  text;
  v_loggi  text;
begin
  select o.driver_id, c.loggi_corrida_id
    into v_driver, v_loggi
    from public.lalamove_orders o
    left join public.promo_corrida_do_loggi c on c.lalamove_order_id = o.id
   where o.id = p_lalamove_order_id;
  if v_driver is not null then
    select nullif(btrim(d.name), ''), nullif(btrim(d.vehicle_plate), '')
      into v_nome, v_placa
      from public.drivers d where d.id = v_driver;
  end if;
  return jsonb_strip_nulls(jsonb_build_object(
    'motorista_primeiro_nome', nullif(split_part(coalesce(v_nome, ''), ' ', 1), ''),
    'veiculo_placa', v_placa,
    'loggi_corrida_id', v_loggi
  ));
end;
$function$
