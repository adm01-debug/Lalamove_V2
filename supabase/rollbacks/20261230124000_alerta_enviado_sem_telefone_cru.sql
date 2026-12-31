-- Desfaz 20261230124000.
--
-- O que volta: a visao alerts_sent_operator_view da 20261230123000 (mascara so o destinatario) e o SELECT
-- da tabela alerts_sent para quem consulta.
--
-- O que NAO volta: a mascara nova. `mascarar_telefones` e `mascarar_telefones_json` ficam como estao, porque
-- elas so escondem mais numero, nunca menos: quem depende delas continua seguro.
--
-- O que a volta devolve de proposito e a leitura da tabela `alerts_sent` ao usuario logado, que e o estado
-- do banco antes desta migration. Sem isso, a tela do historico pararia de funcionar.
BEGIN;

DO $$
BEGIN
  IF to_regclass('public.alerts_sent_operator_view') IS NOT NULL THEN
    EXECUTE 'CREATE OR REPLACE VIEW public.alerts_sent_operator_view WITH (security_invoker = false) AS
     SELECT s.id, s.alert_id, s.channel,
            CASE
              WHEN s.recipient IS NULL THEN NULL
              WHEN has_role(auth.uid(), ''admin''::app_role) OR has_role(auth.uid(), ''manager''::app_role) THEN s.recipient
              ELSE ''***RESTRITO***''::text
            END AS recipient,
            s.status, s.sent_at,
            s.error_message, s.metadata,
            s.created_at, s.delivered_at, s.retry_count
       FROM public.alerts_sent s
      WHERE has_role(auth.uid(), ''admin''::app_role) OR has_role(auth.uid(), ''manager''::app_role) OR has_role(auth.uid(), ''operator''::app_role)';
    EXECUTE 'REVOKE ALL ON public.alerts_sent_operator_view FROM anon, authenticated';
    EXECUTE 'GRANT SELECT ON public.alerts_sent_operator_view TO authenticated';
  END IF;

  IF to_regclass('public.alerts_sent') IS NOT NULL THEN
    EXECUTE 'GRANT SELECT ON public.alerts_sent TO authenticated';
  END IF;
END
$$;

COMMIT;
