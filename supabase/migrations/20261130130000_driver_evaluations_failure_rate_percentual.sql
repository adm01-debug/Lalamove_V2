-- A edge evaluate-driver grava failure_rate em percentual (0..100), mas a
-- constraint original (20260712113111) foi escrita para fracao (0..1): qualquer
-- motorista com mais de 1% de falhas tinha o INSERT rejeitado e a avaliacao
-- desaparecia. Alinha a constraint a unidade que a edge e a UI usam.

-- 1) Solta a constraint antiga (a conversao abaixo precisaria dela liberada).
ALTER TABLE public.driver_evaluations
  DROP CONSTRAINT IF EXISTS driver_evaluations_failure_rate_range;

-- 2) Linhas legadas: so converte de fracao para percentual quando a coluna toda
--    esta em fracao (uma fracao <= 1 e indistinguivel de "1%" por valor, mas se
--    algum percentual ja tivesse entrado na tabela o maximo seria > 1).
DO $$
DECLARE
  v_max numeric;
  v_linhas bigint;
BEGIN
  SELECT max(failure_rate) INTO v_max FROM public.driver_evaluations WHERE failure_rate IS NOT NULL;

  IF v_max IS NOT NULL AND v_max <= 1 THEN
    UPDATE public.driver_evaluations
       SET failure_rate = round(failure_rate * 100, 2)
     WHERE failure_rate IS NOT NULL;
    GET DIAGNOSTICS v_linhas = ROW_COUNT;
    RAISE NOTICE 'driver_evaluations: % linhas legadas convertidas de fracao para percentual', v_linhas;
  ELSIF v_max IS NOT NULL THEN
    RAISE NOTICE 'driver_evaluations: maior failure_rate ja e % (>1), nada a converter', v_max;
  END IF;
END
$$;

-- 3) Recria o CHECK na unidade real, igual a constraint irma de risk_score (0..100).
ALTER TABLE public.driver_evaluations
  ADD CONSTRAINT driver_evaluations_failure_rate_range
  CHECK (failure_rate IS NULL OR (failure_rate >= 0 AND failure_rate <= 100));

COMMENT ON CONSTRAINT driver_evaluations_failure_rate_range ON public.driver_evaluations
  IS 'failure_rate em percentual (0..100), mesma unidade de drivers.failure_rate';