-- Etapa 050 (M-012): o webhook grava uma linha em public.webhook_events por
-- tentativa ANONIMA recusada, com service_role, e a tabela nunca e limpa.
-- Cada requisicao recusada deixa residuo permanente de ate 1000 caracteres.
--
-- (1) Retencao: delete programado dos eventos PROCESSADOS mais antigos, nos
--     moldes de cleanup_old_observability_logs (20260723174310) e do job
--     prune_tracking_events_partitions (docs/CRON_JOBS.md). Nao apaga nada
--     pendente (processed = false), que e o que a operacao ainda vai tratar.
-- (2) Contador de tentativas anonimas por janela (uma linha por chave/janela
--     em vez de N linhas), usando o rate_limit_logs que ja existe e ja tem
--     purga (20260723174310).

-- ---------------------------------------------------------------- (2) contador
-- Indice unico que permite o upsert atomico por (ip, endpoint, janela).
-- NAO inclui user_agent na chave: um atacante troca o cabecalho a cada request
-- e cada valor viraria uma chave nova, que e exatamente o lixo que se quer parar.
CREATE UNIQUE INDEX IF NOT EXISTS uq_rate_limit_logs_janela
  ON public.rate_limit_logs (ip_address, endpoint, window_start);

-- Incrementa o contador da janela aberta ou abre a janela com 1.
-- Atomico (ON CONFLICT no indice acima): N requisicoes concorrentes no mesmo
-- isolate/instancia somam na MESMA linha.
-- SECURITY DEFINER no mesmo padrao de cleanup_old_observability_logs: o webhook
-- escreve com service_role e nao precisa de politica de INSERT para anon.
CREATE OR REPLACE FUNCTION public.registrar_tentativa_rate_limit(
  p_ip inet,
  p_endpoint text,
  p_janela_segundos integer DEFAULT 3600
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_janela integer := GREATEST(COALESCE(p_janela_segundos, 3600), 60);
  v_inicio timestamptz;
  v_total integer;
BEGIN
  -- Janela fixa (truncada), para a mesma tentativa cair sempre na mesma linha.
  v_inicio := to_timestamp(
    floor(extract(epoch FROM now()) / v_janela) * v_janela
  );

  INSERT INTO public.rate_limit_logs (ip_address, endpoint, request_count, window_start, window_end)
  VALUES (p_ip, p_endpoint, 1, v_inicio, v_inicio + make_interval(secs => v_janela))
  ON CONFLICT (ip_address, endpoint, window_start)
  DO UPDATE SET request_count = public.rate_limit_logs.request_count + 1
  RETURNING request_count INTO v_total;

  RETURN v_total;
END;
$$;

REVOKE ALL ON FUNCTION public.registrar_tentativa_rate_limit(inet, text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.registrar_tentativa_rate_limit(inet, text, integer) TO service_role;

-- ---------------------------------------------------------------- (1) retencao
CREATE OR REPLACE FUNCTION public.limpar_webhook_events_antigos(
  p_retencao_dias integer DEFAULT 30
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_dias integer := GREATEST(COALESCE(p_retencao_dias, 30), 1);
  v_apagados integer;
BEGIN
  DELETE FROM public.webhook_events
   WHERE processed = true
     AND created_at < now() - (v_dias || ' days')::interval;
  GET DIAGNOSTICS v_apagados = ROW_COUNT;

  RETURN jsonb_build_object(
    'executed_at', now(),
    'webhook_events_deleted', v_apagados,
    'retention_days', v_dias,
    'success', true
  );
END;
$$;

REVOKE ALL ON FUNCTION public.limpar_webhook_events_antigos(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.limpar_webhook_events_antigos(integer) TO service_role;

-- Agendamento diario (03:17, fora dos jobs ja existentes).
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    PERFORM cron.unschedule('limpar_webhook_events_antigos')
      WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'limpar_webhook_events_antigos');
    PERFORM cron.schedule(
      'limpar_webhook_events_antigos',
      '17 3 * * *',
      $cron$SELECT public.limpar_webhook_events_antigos(30);$cron$
    );
  END IF;
END
$$;
