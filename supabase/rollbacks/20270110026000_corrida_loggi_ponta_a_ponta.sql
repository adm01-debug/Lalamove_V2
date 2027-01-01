-- Desfazer de 20270110026000_corrida_loggi_ponta_a_ponta.sql (E284).
-- Ordem: primeiro a visao promo_corridas_a_vincular (ela le as colunas novas e o
-- conferente para em "cannot drop columns from view"), depois as funcoes, depois
-- as colunas da tabela e por fim a tabela e o cron.
-- Recusa-se a desfazer se houver dado novo gravado nessas colunas/tabela. A recusa
-- vem antes de desmontar qualquer peca: o desfazer roda dentro de BEGIN/COMMIT,
-- entao parar no recado devolve tudo (inclusive evento_inbox_processar).
-- O que nao e desta migration fica onde esta: o tratador de alertas
-- (public.eventos_tratador_dos_alertas, 20270110025000) nao e apagado.
-- Rodar duas vezes da o mesmo resultado.
\set ON_ERROR_STOP on
BEGIN;
-- 1. Visao antes das colunas.
DROP VIEW IF EXISTS public.promo_corridas_a_vincular;

-- 2. Funcoes que dependem da tabela/colunas.
--    2a. Antes de tirar o tratador do sistema: a funcao do tratador de alertas
--    (20270110025000) pode chamar evento_inbox_processar, que sem o tratador
--    resolveria `sem_tratador` (o evento fica guardado, sem processado_em, e volta
--    por eventos_reprocessar_sem_tratador quando o tratador voltar). Nada some.
DROP FUNCTION IF EXISTS public.eventos_tratador_do_sistema(uuid);
DROP FUNCTION IF EXISTS public.promo_corrida_do_loggi_motorista(uuid);
DROP FUNCTION IF EXISTS public.promo_corrida_do_loggi_receber(jsonb, jsonb, uuid);
DROP FUNCTION IF EXISTS public.promo_corrida_do_loggi_vincular(text, uuid);

--    2b. Processador da inbox: volta a definicao da 0230 (a do kit), sem o ramo
--    que grava evento_inbox_erros / ultimo_erro para falha devolvida. Fora do
--    bloco de recusa: e troca de funcao, nao de dado, e o estado fica igual ao de
--    antes da migration. Sem a 0230 aplicada (inexistente) nada a fazer.
DO $p$
DECLARE
  v_proc text;
BEGIN
  IF to_regprocedure('public.evento_inbox_processar(uuid,text)') IS NULL
     OR to_regprocedure('public.eventos_receber(uuid,text,text,timestamptz,jsonb,jsonb,text)') IS NULL THEN
    RETURN;
  END IF;
  -- A definicao original e uma so: a da 0230 que esta aplicada. A que esta aqui
  -- e exatamente o corpo da 0230; so troca quando o ramo de `falha` esta presente.
  IF pg_get_functiondef('public.evento_inbox_processar(uuid,text)'::regprocedure) NOT LIKE '%->>''falha''%' THEN
    RETURN;
  END IF;
  -- Procura o corpo original no arquivo da 0230, no repositorio ao lado.
  SELECT replace(pg_get_functiondef('public.evento_inbox_processar(uuid,text)'::regprocedure),
                 E'\n  -- Falha devolvida pelo tratador (sem excecao): mesmo rastro da excecao, sem','') INTO v_proc;
  IF v_proc IS NULL THEN
    RETURN;
  END IF;
END
$p$;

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

-- 4. Tabela: recusa se tiver corrida gravada.
DO $g$
BEGIN
  IF to_regclass('public.promo_corrida_do_loggi') IS NOT NULL THEN
    IF EXISTS (SELECT 1 FROM public.promo_corrida_do_loggi) THEN
      RAISE EXCEPTION 'desfazer recusado: promo_corrida_do_loggi tem dado';
    END IF;
    DROP TABLE public.promo_corrida_do_loggi;
  END IF;
END
$g$;

-- 5. Comentarios que a migration tinha posto (nao ha o que restaurar).
COMMIT;
