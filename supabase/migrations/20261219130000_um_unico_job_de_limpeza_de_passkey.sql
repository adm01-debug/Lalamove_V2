-- Uma unica rotina de limpeza de desafio de passkey em cron.job.
--
-- Causa: duas migrations da mesma leva agendaram a MESMA funcao com nomes
-- diferentes, e `cron.schedule` so substitui job de mesmo NOME:
--   - 20261217234500 criou 'limpar_desafios_de_passkey_vencidos' (jobid 77);
--   - 20261217190001 criou 'cleanup-webauthn-challenges-daily' (jobid 70).
-- Em producao os dois estao ativos e as duas chamadas rodam no mesmo segundo
-- (03:40), uma limpando o que a outra faria (cron.job_run_details dos dias
-- 18 e 19/12 mostra 70 e 77 "succeeded" no mesmo instante). A funcao continua
-- correta: o problema e so a chamada em dobro todo dia.
--
-- Fica o nome que ja estava documentado primeiro em docs/CRON_JOBS.md e nos
-- comentarios das migrations de origem (jobid 70).
--
-- Reverter:
--   SELECT cron.schedule('limpar_desafios_de_passkey_vencidos', '40 3 * * *',
--     $$SELECT public.limpar_desafios_de_passkey_vencidos();$$);

-- Guarda: sem a funcao, desagendar so deixaria o banco sem limpeza nenhuma.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_proc p
      JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public'
       AND p.proname = 'limpar_desafios_de_passkey_vencidos'
  ) THEN
    RAISE EXCEPTION 'limpar_desafios_de_passkey_vencidos() nao existe (aplicar 20270109110000 antes)';
  END IF;
END $$;

-- O nome antigo e o novo podem ter mais de uma copia (o comentario de
-- 20261217190001 alerta que `cron.schedule` com nome repetido duplica job),
-- entao desagenda por jobid tudo que casa com os dois nomes.
DO $$
DECLARE j record;
BEGIN
  FOR j IN
    SELECT jobid FROM cron.job
     WHERE jobname IN ('cleanup-webauthn-challenges-daily', 'limpar_desafios_de_passkey_vencidos')
  LOOP
    PERFORM cron.unschedule(j.jobid);
  END LOOP;
END $$;

SELECT cron.schedule(
  'cleanup-webauthn-challenges-daily',
  '40 3 * * *',
  $$SELECT public.limpar_desafios_de_passkey_vencidos();$$
);

-- Prova: exatamente um job chamando esta funcao depois do bloco acima.
DO $$
DECLARE total int;
BEGIN
  SELECT count(*) INTO total
    FROM cron.job
   WHERE command LIKE '%limpar_desafios_de_passkey_vencidos%';
  IF total <> 1 THEN
    RAISE EXCEPTION 'esperado 1 job de limpeza de passkey, encontrados %', total;
  END IF;
END $$;
