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
begin
  select * into i from public.evento_inbox where evento_id = p_evento_id;
  if not found or i.processado_em is not null then
    return null;
  end if;
  -- Sem a funcao (sistema sem tratador em SQL, ou copia do kit sem o tarefas):
  -- o evento fica na inbox para o tratador futuro. Nao e erro do emissor.
  -- O tratador do kit tem 4 argumentos (id, tipo, origem, dados), todos ja
  -- lidos da linha em `i`; a assinatura de 1 argumento nunca existiu.
  if to_regprocedure(v_fn || case when v_fn = 'public.tarefas_processar_evento'
                                  then '(uuid,text,text,jsonb)' else '(uuid)' end) is null then
    update public.evento_inbox set motivo = 'sem_tratador'
     where evento_id = p_evento_id and motivo is distinct from 'sem_tratador';
    return null;
  end if;
  begin
    if v_fn = 'public.tarefas_processar_evento' then
      -- Os ids universais entram nas regras como campos de `dados` (mesma
      -- mescla que a edge tarefas-inbox faz em inbox.ts); os de `dados` vencem.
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
    -- Agora ha quem trate, e falhou: o motivo passa a ser o erro.
    update public.evento_inbox set motivo = null where evento_id = p_evento_id and motivo is not null;
    return null;
  end;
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
