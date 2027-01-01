-- Desfaz 20270110024000.
--
-- O que volta: a visao alerts_sent_operator_view da 20270110021000 (mascara so o destinatario) e o SELECT
-- da tabela alerts_sent para quem consulta.
--
-- O que volta tambem: a mascara de texto `mascarar_telefones` da main (a que exige DDD). Ela e mais fraca, por
-- isso a volta so vale enquanto a 024000 sai junto; se a 0124000 for reaplicada, a mascara nova entra de novo.
--
-- O que NAO volta: `mascarar_telefones_json`, que nasce na 20270110021000: ela e anterior a esta migration.
--
-- O que a volta devolve de proposito e a leitura da tabela `alerts_sent` ao usuario logado, que e o estado
-- do banco antes desta migration. Sem isso, a tela do historico pararia de funcionar.
BEGIN;

-- 1. a mascara de texto volta a da main (exige DDD)
CREATE OR REPLACE FUNCTION public.mascarar_telefones(p_texto text)
RETURNS text LANGUAGE sql IMMUTABLE PARALLEL SAFE SET search_path = '' AS $volta$
  SELECT regexp_replace(
           p_texto,
           '(?<!\d)(\+?55[\s.-]?)?\(?\d{2}\)?[\s.-]?9?[\s.-]?\d{4}[\s.-]?\d{4}(?!\d)',
           '***RESTRITO***', 'g');
$volta$;
REVOKE ALL ON FUNCTION public.mascarar_telefones(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mascarar_telefones(text) TO authenticated, service_role;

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
