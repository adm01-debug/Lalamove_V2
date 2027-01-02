-- Um so job de limpeza de desafios de passkey.
--
-- 20261217190001 e 20261217234500 agendaram a mesma funcao, no mesmo horario, com
-- nomes diferentes. A 20261217190002 deveria deixar um so, mas roda ANTES da
-- 20261217234500: num banco montado do zero sobram os dois. Fica o
-- `limpar_desafios_de_passkey_vencidos`, que e o que a ultima migration agenda.
-- Onde so existe um dos dois nomes, nada muda.
--
-- Reverter:
--   SELECT cron.schedule('cleanup-webauthn-challenges-daily', '40 3 * * *',
--     $$SELECT public.limpar_desafios_de_passkey_vencidos();$$);

SELECT cron.unschedule(antigo.jobid)
  FROM cron.job antigo
 WHERE antigo.jobname = 'cleanup-webauthn-challenges-daily'
   AND EXISTS (
     SELECT 1 FROM cron.job atual
      WHERE atual.jobname = 'limpar_desafios_de_passkey_vencidos'
   );
