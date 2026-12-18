-- Arquivo restaurado do original 20270110007000, que ja foi aplicado em producao
-- (supabase_migrations.schema_migrations tem a versao 20270110007000) mas nunca chegou
-- na main. Reemitido com versao nova apenas para o repo voltar a descrever o
-- banco; o conteudo abaixo e idempotente e nao muda nada ao rodar de novo.
--
-- Item 770 (B-EDGE-21), parte que ficou faltando: a migration
-- 20270109110000 criou `limpar_desafios_de_passkey_vencidos()` e comentou que
-- "esta funcao e chamada pela mesma rotina de limpeza dos outros caches", mas
-- nenhuma rotina a chamava - nem `run_daily_cleanup` (so tokens e tentativas de
-- login), nem `cron.job`. A funcao existia e a tabela so crescia.
--
-- Corrigido aqui com um job proprio, no mesmo horario das outras limpezas.
-- A funcao ja e idempotente e apaga o que venceu ha mais de 1 hora.
--
-- Reverter:
--   SELECT cron.unschedule('cleanup-webauthn-challenges-daily');

-- Guarda: sem a funcao o job nasceria quebrado e falharia todo dia calado.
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

-- Recriar sempre: `cron.schedule` com jobname repetido cria job duplicado.
SELECT cron.unschedule('cleanup-webauthn-challenges-daily')
 WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'cleanup-webauthn-challenges-daily');

SELECT cron.schedule(
  'cleanup-webauthn-challenges-daily',
  '40 3 * * *',
  $$SELECT public.limpar_desafios_de_passkey_vencidos();$$
);

-- Prova: o job precisa existir depois do bloco acima.
DO $$
DECLARE faltando int;
BEGIN
  SELECT count(*) INTO faltando FROM cron.job WHERE jobname = 'cleanup-webauthn-challenges-daily';
  IF faltando <> 1 THEN
    RAISE EXCEPTION 'job de limpeza de desafios de passkey nao agendado (encontrados %)', faltando;
  END IF;
END $$;
