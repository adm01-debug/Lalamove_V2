-- As RPCs tem de devolver exatamente o bloco `rpc` do fixture. O vitest
-- (src/hooks/__tests__/agregadosDeEntrega.paridade.test.ts) prova que esse
-- bloco da na tela os mesmos numeros do calculo no navegador.
INSERT INTO public.lalamove_orders
SELECT * FROM jsonb_populate_recordset(
  NULL::public.lalamove_orders, current_setting('teste.fixture')::jsonb -> 'orders');

CREATE FUNCTION public.conferir_agregados() RETURNS void LANGUAGE plpgsql AS $$
DECLARE
  f jsonb := current_setting('teste.fixture')::jsonb;
  c jsonb := f -> 'chamadas';
  obtido jsonb;
  nome text;
BEGIN
  FOREACH nome IN ARRAY ARRAY['get_metricas_de_entrega','get_entregas_por_motorista','get_mapa_de_calor_de_entregas'] LOOP
    obtido := CASE nome
      WHEN 'get_metricas_de_entrega' THEN public.get_metricas_de_entrega(
        (c -> nome ->> 'p_from')::timestamptz, (c -> nome ->> 'p_hoje')::timestamptz)::jsonb
      WHEN 'get_entregas_por_motorista' THEN public.get_entregas_por_motorista()::jsonb
      ELSE public.get_mapa_de_calor_de_entregas((c -> nome ->> 'p_from')::timestamptz)::jsonb
    END;
    IF obtido IS DISTINCT FROM f -> 'rpc' -> nome THEN
      RAISE EXCEPTION '% divergiu do fixture: %', nome, obtido;
    END IF;
  END LOOP;
END $$;

SELECT public.conferir_agregados();

-- SECURITY INVOKER: sem papel a RLS esvazia o resultado; com papel, igual.
SET ROLE authenticated;
DO $$
BEGIN
  IF (public.get_metricas_de_entrega('-infinity', 'infinity') ->> 'total')::int <> 0
     OR public.get_entregas_por_motorista()::jsonb <> '[]'::jsonb
     OR (public.get_mapa_de_calor_de_entregas('-infinity') ->> 'total')::int <> 0 THEN
    RAISE EXCEPTION 'RPC de agregado ignorou a RLS';
  END IF;
END $$;
SET teste.papel = 'operador';
SELECT public.conferir_agregados();
RESET teste.papel;

SET ROLE anon;
DO $$
BEGIN
  PERFORM public.get_entregas_por_motorista();
  RAISE EXCEPTION 'anon conseguiu executar a RPC de agregado';
EXCEPTION WHEN insufficient_privilege THEN
  NULL;
END $$;
RESET ROLE;
