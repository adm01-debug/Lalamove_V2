-- Desfazer de 20270110026000_corrida_loggi_ponta_a_ponta.sql (E284).
-- Ordem: primeiro a visao promo_corridas_a_vincular (ela le as colunas novas e o
-- conferente para em "cannot drop columns from view"), depois as funcoes, depois
-- as colunas da tabela e por fim a tabela e o cron.
-- Recusa-se a desfazer se houver dado novo gravado nessas colunas/tabela. A
-- conferencia vem antes de desmontar qualquer peca: o desfazer roda dentro de
-- BEGIN/COMMIT, entao parar no recado devolve tudo (funcoes e processador).
-- O que nao e desta migration fica onde esta: o tratador de alertas
-- (public.eventos_tratador_dos_alertas, 20270110025000) nao e apagado.
-- Rodar duas vezes da o mesmo resultado.
\set ON_ERROR_STOP on
BEGIN;

-- 0. Conferencia antes de qualquer DROP: com dado gravado a migration nao sai.
DO $g$
DECLARE
  v_achou int;
BEGIN
  IF to_regclass('public.promo_corrida_do_loggi') IS NOT NULL THEN
    EXECUTE 'SELECT 1 FROM public.promo_corrida_do_loggi LIMIT 1' INTO v_achou;
    IF FOUND THEN
      RAISE EXCEPTION 'desfazer recusado: promo_corrida_do_loggi tem dado';
    END IF;
  END IF;
END
$g$;

-- 1. Visao antes das colunas.
DROP VIEW IF EXISTS public.promo_corridas_a_vincular;

-- 2. Funcoes que dependem da tabela/colunas.
DROP FUNCTION IF EXISTS public.eventos_tratador_do_sistema(uuid);
DROP FUNCTION IF EXISTS public.promo_corrida_do_loggi_motorista(uuid);
DROP FUNCTION IF EXISTS public.promo_corrida_do_loggi_receber(jsonb, jsonb, uuid);
DROP FUNCTION IF EXISTS public.promo_corrida_do_loggi_vincular(text, uuid);

-- 3. Cron do despachante (o job tambem sai: sem a funcao nova ele chamaria a edge
--    sem x-cron-secret) e o despachante.
DO $c$
BEGIN
  IF to_regclass('cron.job') IS NOT NULL
     AND EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'promo-eventos-despachante-1min') THEN
    PERFORM cron.unschedule('promo-eventos-despachante-1min');
  END IF;
END
$c$;
DROP FUNCTION IF EXISTS public.eventos_invoke_despachante();

-- 3b. Comentarios e tabela de destino do Lalamove no barramento.
--     O comentario da tabela evento_destinos volta ao da main (so os destinos do kit).
COMMENT ON TABLE public.evento_destinos IS NULL;

-- 4. Tabela (vazia, conferida no passo 0).
DROP TABLE IF EXISTS public.promo_corrida_do_loggi;

-- 5. Processador da inbox: volta o corpo da 0230 (o do kit), sem o ramo que grava
--    evento_inbox_erros e ultimo_erro para falha devolvida pelo tratador. E troca
--    de funcao, nao de dado. Sem a 0230 aplicada nao ha o que trocar.
DO $p$
DECLARE
  v_actual text := pg_get_functiondef('public.evento_inbox_processar(uuid,text)'::regprocedure);
  v_novo   text := $body$
create or replace function public.evento_inbox_processar(p_evento_id uuid, p_processar text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $func$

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
$func$;
$body$;
BEGIN
  IF v_actual IS NULL OR v_novo IS NULL THEN
    RETURN;
  END IF;
  -- So troca se ainda for a versao com o ramo de falha (o desfazer e idempotente).
  IF position('->>''falha''' in v_actual) > 0 THEN
    EXECUTE v_novo;
  END IF;
END
$p$;

COMMIT;
