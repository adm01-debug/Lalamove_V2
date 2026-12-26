CREATE OR REPLACE FUNCTION public.eventos_rota_testar(p_origem text, p_destino text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  d        record;
  v_origem text := nullif(btrim(coalesce(p_origem, '')), '');
  v_id     uuid;
  v_ret    jsonb := '[]'::jsonb;
begin
  if v_origem is null then
    raise exception 'origem_obrigatoria' using errcode = '22023';
  end if;
  if p_destino is not null
     and not exists (select 1 from public.evento_destinos x where x.nome = p_destino) then
    raise exception 'destino_inexistente: %', p_destino using errcode = '22023';
  end if;
  for d in
    select x.nome, x.ativo from public.evento_destinos x
     where p_destino is null or x.nome = p_destino
     order by x.nome
  loop
    if not d.ativo then
      v_ret := v_ret || jsonb_build_object('destino', d.nome, 'resultado', 'desligado');
      continue;
    end if;
    v_id := null;
    select o.evento_id into v_id
      from public.outbox o
      join public.outbox_entregas e on e.evento_id = o.evento_id
     where o.tipo = 'kit.rota.teste' and e.destino = d.nome
       and e.status in ('pendente', 'enviando', 'erro')
     limit 1;
    if v_id is not null then
      -- Teste anterior parado em erro (esperando a vez): tenta de novo AGORA e
      -- limpa o motivo antigo, senao quem acabou de consertar a rota continuaria
      -- vendo `falhando` ate a proxima tentativa. As tentativas nao zeram.
      update public.outbox_entregas e
         set status = 'pendente', proxima_tentativa_em = now(), ultimo_erro = null
       where e.evento_id = v_id and e.destino = d.nome and e.status = 'erro';
      v_ret := v_ret || jsonb_build_object('destino', d.nome, 'resultado', 'em_andamento', 'evento_id', v_id);
      continue;
    end if;
    v_id := gen_random_uuid();
    -- correlacao_id: recebedor em envelope v2 recusa aviso sem ela.
    insert into public.outbox (evento_id, tipo, versao, origem, ids, dados, chave_unica)
    values (v_id, 'kit.rota.teste', 1, v_origem,
            jsonb_build_object('rota_teste_id', v_id::text, 'correlacao_id', v_id::text),
            jsonb_build_object('destino', d.nome),
            'rota:' || d.nome || ':' || v_id::text);
    insert into public.outbox_entregas (evento_id, destino) values (v_id, d.nome);
    v_ret := v_ret || jsonb_build_object('destino', d.nome, 'resultado', 'enfileirado', 'evento_id', v_id);
  end loop;
  return v_ret;
end;
$function$
