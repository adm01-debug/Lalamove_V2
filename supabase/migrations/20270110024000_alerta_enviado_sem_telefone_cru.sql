-- Fecha os quatro furos do laudo do conferente na 20270110021000 (alerts_sent_operator_view):
--   (1) error_message e metadata iam crus para o operador, com o numero inteiro dentro do texto e do json;
--   (2) a visao era decorativa: o operator ja lia a tabela alerts_sent inteira pela policy da 20261203;
--   (3) mascarar_telefones deixava passar celular sem DDD (98765-4321, 987654321, 9 8765-4321);
--   (4) mascarar_telefones_json nao mascarava numero guardado como numero ({"tel": 11987654321}).
--
-- O QUE NAO FAZ: nao apaga aviso nenhum, nao mexe em quem envia e nao abre tabela para o visitante.
-- Rodar de novo da o mesmo resultado. Reversao: supabase/rollbacks/20270110024000_alerta_enviado_sem_telefone_cru.sql

-- ---------------------------------------------------------------------------
-- 1. A mascara de texto passa a cobrir a forma sem DDD
-- ---------------------------------------------------------------------------
-- Antes: exigia DDD. Agora cobre, nesta ordem, o numero com DDD/55, o celular de nove digitos sem DDD
-- (98765-4321 ou 987654321) e o fixo de oito digitos sem DDD. `(?<!\d)` e `(?!\d)` nas pontas impedem
-- que um pedaco no meio de um numero maior seja trocado.
CREATE OR REPLACE FUNCTION public.mascarar_telefones(p_texto text)
RETURNS text LANGUAGE sql IMMUTABLE PARALLEL SAFE SET search_path = '' AS $$
  SELECT regexp_replace(
           regexp_replace(
             regexp_replace(
               p_texto,
               '(?<!\d)(\+?55[\s.-]?)?\(?\d{2}\)?[\s.-]?9?[\s.-]?\d{4}[\s.-]?\d{4}(?!\d)',
               '***RESTRITO***', 'g'),
             '(?<!\d)9?[\s.-]?\d{4}[\s.-]?\d{4}(?!\d)',
             '***RESTRITO***', 'g'),
           '(?<!\d)(\+?55[\s.-]?)?\(?\d{2}\)?[\s.-]?\d{4}[\s.-]?\d{4}(?!\d)',
           '***RESTRITO***', 'g');
$$;
REVOKE ALL ON FUNCTION public.mascarar_telefones(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mascarar_telefones(text) TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 2. O json mascara numero, guarde ele como texto ou como numero
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.mascarar_telefones_json(p_valor jsonb)
RETURNS jsonb LANGUAGE plpgsql IMMUTABLE PARALLEL SAFE SET search_path = '' AS $corpo$
DECLARE
  mascarado text;
BEGIN
  IF jsonb_typeof(p_valor) = 'object' THEN
    RETURN (SELECT COALESCE(jsonb_object_agg(e.chave, CASE
              WHEN e.chave ~* '(phone|telefone|celular|whats)' AND jsonb_typeof(e.valor) IN ('string', 'number')
              THEN to_jsonb('***RESTRITO***'::text) ELSE public.mascarar_telefones_json(e.valor) END), '{}'::jsonb)
       FROM jsonb_each(p_valor) e(chave, valor));
  END IF;
  IF jsonb_typeof(p_valor) = 'array' THEN
    RETURN (SELECT COALESCE(jsonb_agg(public.mascarar_telefones_json(e.valor) ORDER BY e.n), '[]'::jsonb)
       FROM jsonb_array_elements(p_valor) WITH ORDINALITY e(valor, n));
  END IF;
  IF jsonb_typeof(p_valor) = 'string' THEN
    RETURN to_jsonb(public.mascarar_telefones(p_valor #>> '{}'));
  END IF;
  -- Numero sozinho no json: vira texto, passa pela mascara e volta como texto mascarado.
  IF jsonb_typeof(p_valor) = 'number' THEN
    mascarado := public.mascarar_telefones(p_valor #>> '{}');
    IF mascarado = (p_valor #>> '{}') THEN
      RETURN p_valor;
    END IF;
    RETURN to_jsonb(mascarado);
  END IF;
  RETURN p_valor;
END;
$corpo$;
REVOKE ALL ON FUNCTION public.mascarar_telefones_json(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mascarar_telefones_json(jsonb) TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 3. A tabela deixa de ser legivel por quem consulta: so a visao decide por papel
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  tinha_select boolean;
BEGIN
  tinha_select := has_table_privilege('authenticated', 'public.alerts_sent', 'SELECT');
  RAISE NOTICE 'alerts_sent: authenticated tinha SELECT de tabela = %', tinha_select;
  -- So fecha a leitura. INSERT/UPDATE/DELETE ficam como estao: quem envia o aviso e o servidor.
  EXECUTE 'REVOKE SELECT ON public.alerts_sent FROM anon, authenticated';
  -- A policy da 20261203 continua valendo para o servidor e para o dono da visao; o que sai e o caminho
  -- da tabela para o usuario logado.
  IF has_table_privilege('authenticated', 'public.alerts_sent', 'SELECT') THEN
    RAISE EXCEPTION 'alerts_sent: a leitura da tabela continua liberada';
  END IF;
END
$$;

-- ---------------------------------------------------------------------------
-- 4. A visao mascara as quatro colunas que podem levar o numero
-- ---------------------------------------------------------------------------
-- A visao nasce na 20270110014000; o `IF NOT EXISTS` mantem esta migration rodavel sozinha, mas nao e o
-- caminho normal: a 014000 entra antes dela.
DO $visao$
BEGIN
  IF to_regclass('public.alerts_sent_operator_view') IS NULL THEN
    EXECUTE $v$CREATE VIEW public.alerts_sent_operator_view WITH (security_invoker = false) AS SELECT s.id, s.alert_id, s.channel, s.recipient, s.status, s.sent_at, s.error_message, s.metadata, s.created_at, s.delivered_at, s.retry_count FROM public.alerts_sent s WHERE false$v$;
  END IF;
END
$visao$;
CREATE OR REPLACE VIEW public.alerts_sent_operator_view WITH (security_invoker = false) AS
 SELECT s.id, s.alert_id, s.channel,
        CASE
          WHEN s.recipient IS NULL THEN NULL
          WHEN has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) THEN s.recipient
          ELSE '***RESTRITO***'::text
        END AS recipient,
        s.status, s.sent_at,
        CASE
          WHEN s.error_message IS NULL THEN NULL
          WHEN has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) THEN s.error_message
          ELSE public.mascarar_telefones(s.error_message)
        END AS error_message,
        CASE
          WHEN s.metadata IS NULL THEN NULL
          WHEN has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) THEN s.metadata
          ELSE public.mascarar_telefones_json(s.metadata)
        END AS metadata,
        s.created_at, s.delivered_at, s.retry_count
   FROM public.alerts_sent s
  WHERE has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'operator'::app_role);
COMMENT ON VIEW public.alerts_sent_operator_view IS
  'Avisos enviados para as telas; destinatario, texto de erro e dados do envio inteiros so para administrador e gerente. Manter security_invoker = false e sem SELECT na tabela.';
REVOKE ALL ON public.alerts_sent_operator_view FROM anon, authenticated;
GRANT SELECT ON public.alerts_sent_operator_view TO authenticated;
