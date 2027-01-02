CREATE OR REPLACE FUNCTION public.evento_inbox_processar(p_evento_id uuid, p_processar text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  i         public.evento_inbox%rowtype;
  v_fn      text := coalesce(
                 nullif(btrim(coalesce(p_processar, '')), ''),
                 case when to_regprocedure('public.eventos_tratador_do_sistema(uuid)') is not null
                      then 'public.eventos_tratador_do_sistema'
                      else 'public.tarefas_processar_evento' end);
  v_ret     jsonb;
  v_falha   text;
  v_id      text;
begin
  select * into i from public.evento_inbox where evento_id = p_evento_id;
  if not found or i.processado_em is not null then
    return null;
  end if;
  if to_regprocedure(v_fn || case when v_fn = 'public.tarefas_processar_evento'
                                  then '(uuid,text,text,jsonb)' else '(uuid)' end) is null then
    update public.evento_inbox set motivo = 'sem_tratador'
     where evento_id = p_evento_id and motivo is distinct from 'sem_tratador';
    return null;
  end if;
  begin
    if v_fn = 'public.tarefas_processar_evento' then
      v_ret := public.tarefas_processar_evento(p_evento_id, i.tipo, i.origem, coalesce(i.ids, '{}'::jsonb) || coalesce(i.dados, '{}'::jsonb));
    else
      execute format('select to_jsonb(%s($1))', v_fn) into v_ret using p_evento_id;
    end if;
  exception when others then
    insert into public.evento_inbox_erros (evento_id, tipo, erro)
    values (i.evento_id, i.tipo, left(SQLERRM, 2000))
    on conflict (evento_id) do update
      set erro = excluded.erro,
          tentativas = public.evento_inbox_erros.tentativas + 1,
          ultimo_em = now(),
          resolvido_em = null;
    update public.evento_inbox set motivo = null where evento_id = p_evento_id and motivo is not null;
    return null;
  end;
  -- Falha devolvida pelo tratador (sem excecao): mesmo rastro da excecao, sem
  -- carimbar processado_em. `falha` vazio ou null conta como sucesso.
  v_falha := case when jsonb_typeof(v_ret) = 'object'
                   and nullif(btrim(coalesce(v_ret->>'falha', '')), '') is not null
              then left(v_ret->>'falha', 2000) end;
  if v_falha is not null then
    insert into public.evento_inbox_erros (evento_id, tipo, erro)
    values (i.evento_id, i.tipo, v_falha)
    on conflict (evento_id) do update
      set erro = excluded.erro,
          tentativas = public.evento_inbox_erros.tentativas + 1,
          ultimo_em = now(),
          resolvido_em = null;
    update public.evento_inbox set motivo = null where evento_id = p_evento_id and motivo is not null;
    if i.tipo = 'corrida.solicitada' and to_regclass('public.promo_corrida_do_loggi') is not null then
      v_id := nullif(btrim(coalesce(i.ids->>'loggi_corrida_id', '')), '');
      -- So cria/atualiza a corrida quando o dado cabe nas CHECKs da tabela: tipo fora
      -- da lista fica null e id com mais de 200 caracteres nao entra. O erro ja esta
      -- em evento_inbox_erros; nada aqui pode desfazer esse registro.
      if v_id is null or length(v_id) > 200 then
        null;
      else
        begin
          insert into public.promo_corrida_do_loggi (
            loggi_corrida_id, loggi_coleta_id, loggi_entrega_id, champions_pedido_id,
            tipo, pedida_pelo_evento, criada_por, ultimo_erro
          ) values (
            v_id,
            nullif(btrim(coalesce(i.ids->>'loggi_coleta_id', '')), ''),
            nullif(btrim(coalesce(i.ids->>'loggi_entrega_id', '')), ''),
            nullif(btrim(coalesce(i.ids->>'champions_pedido_id', '')), ''),
            case when btrim(coalesce(i.dados->>'tipo', '')) in ('coleta','entrega','devolucao','transferencia')
                 then btrim(i.dados->>'tipo') end,
            i.evento_id, 'evento', v_falha
          )
          on conflict (loggi_corrida_id) do update
            set ultimo_erro   = excluded.ultimo_erro,
                atualizada_em = now();
        exception when others then
          raise warning 'corrida do Loggi sem ultimo_erro: %', SQLERRM;
        end;
      end if;
    end if;
    return v_ret;
  end if;
  update public.evento_inbox_erros set resolvido_em = now()
   where evento_id = p_evento_id and resolvido_em is null;
  if jsonb_typeof(v_ret) = 'object' and v_ret->>'sem_tratador' = 'true' then
    update public.evento_inbox set motivo = 'sem_tratador'
     where evento_id = p_evento_id and motivo is distinct from 'sem_tratador';
    return v_ret;
  end if;
  update public.evento_inbox set processado_em = now(), motivo = null where evento_id = p_evento_id;
  return v_ret;
end;
$function$
