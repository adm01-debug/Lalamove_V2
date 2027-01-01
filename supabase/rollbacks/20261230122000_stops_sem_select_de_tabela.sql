-- Reversao de 20261230122000_stops_sem_select_de_tabela.sql
-- Volta ao estado de antes da migration: a leitura continua por coluna e a escrita fica como esta
-- em producao (esta migration nao mexe em escrita; o desfazer tambem nao).
-- leitura por coluna das colunas abertas - `contact_phone` fica SEM leitura para
-- authenticated e anon (o numero so sai pela visao com mascara por papel). SELECT de tabela
-- no lalamove_stops continua fechado. orders_safe_view fica em security_invoker = false, como esta no ar

-- `contact_phone` continua sem leitura de tabela mesmo depois do desfazer: a mascara
-- por papel e feita pela visao `lalamove_stops_operator_view`, e o REVOKE por coluna
-- deixa as demais legiveis (a tela de paradas le `address`, `contact_name`, `remarks`
-- e as colunas de POD direto da tabela). Sem esta linha o desfazer devolveria o numero
-- inteiro a qualquer usuario logado.
-- Estado de antes da 20261230122000, com a excecao pedida: a leitura volta por coluna (as colunas
-- abertas) e `contact_phone` continua SEM leitura. Sem GRANT de escrita: INSERT e UPDATE de
-- authenticated em lalamove_stops sao false em producao (medido), e o desfazer devolveria escrita
-- que nao existia.
--
-- Medido neste Postgres (17):
--   * `GRANT SELECT ON tabela` devolve a leitura de TODAS as colunas: o `REVOKE SELECT (coluna)`
--     feito ANTES e anulado por ele;
--   * `REVOKE SELECT (coluna)` feito DEPOIS do GRANT de tabela nao cria ACL da coluna e nao fecha nada;
--   * o que fecha a coluna e `REVOKE SELECT ON tabela` + `GRANT SELECT (colunas abertas)` — foi
--     assim que a 20270110017000 fechou. Depois, INSERT/UPDATE por tabela ou por coluna.
-- Lista aberta = todas as colunas menos `contact_phone`: o numero so sai pela visao com mascara
-- por papel. A escrita continua inteira, inclusive em contact_phone.
REVOKE SELECT ON public.lalamove_stops FROM authenticated, anon;
DO $$
DECLARE
  cols text;
BEGIN
  SELECT string_agg(quote_ident(a.attname), ', ' ORDER BY a.attnum)
    INTO cols
    FROM pg_attribute a
   WHERE a.attrelid = 'public.lalamove_stops'::regclass
     AND a.attnum > 0 AND NOT a.attisdropped
     AND a.attname <> 'contact_phone';
  IF cols IS NULL THEN
    RAISE EXCEPTION 'lalamove_stops sem colunas para reabrir';
  END IF;
  EXECUTE 'GRANT SELECT (' || cols || ') ON public.lalamove_stops TO authenticated';
END
$$;

DO $$
BEGIN
  IF has_column_privilege('authenticated', 'public.lalamove_stops', 'contact_phone', 'SELECT')
     OR has_column_privilege('anon', 'public.lalamove_stops', 'contact_phone', 'SELECT') THEN
    RAISE EXCEPTION 'lalamove_stops.contact_phone ficou legivel depois do desfazer';
  END IF;
  IF NOT has_column_privilege('authenticated', 'public.lalamove_stops', 'contact_name', 'SELECT')
     OR NOT has_column_privilege('authenticated', 'public.lalamove_stops', 'remarks', 'SELECT') THEN
    RAISE EXCEPTION 'lalamove_stops perdeu coluna que a tela de paradas le';
  END IF;
END
$$;

ALTER VIEW public.orders_safe_view SET (security_invoker = false);

DO $$
BEGIN
  IF to_regclass('public.lalamove_stops_operator_view') IS NOT NULL THEN
    EXECUTE $c$COMMENT ON VIEW public.lalamove_stops_operator_view IS
      'Paradas do pedido para as telas; telefone inteiro so para administrador e gerente.'$c$;
  END IF;
END
$$;

COMMENT ON VIEW public.orders_safe_view IS NULL;