-- Desfazer de 20261230121000_corrida_loggi_ponta_a_ponta.sql (E284).
-- Ordem: primeiro a visao promo_corridas_a_vincular (ela le as colunas novas e o
-- conferente para em "cannot drop columns from view"), depois as funcoes, depois
-- as colunas da tabela e por fim a tabela e o cron.
-- Recusa-se a desfazer se houver dado novo gravado nessas colunas/tabela.
-- Rodar duas vezes da o mesmo resultado.
\set ON_ERROR_STOP on
BEGIN;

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
