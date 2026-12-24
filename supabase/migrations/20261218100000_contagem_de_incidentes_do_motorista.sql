-- Item 28 (revalidacao 18/12): a avaliacao de risco lia `driver_incidents` com
-- `select('*')` e contava as linhas em JS. O PostgREST devolve no maximo
-- `db-max-rows` (padrao 1000) linhas, entao um motorista com mais de 1000
-- incidentes abertos tinha a contagem truncada e o risco calculado a menos —
-- sem nenhum aviso. A contagem passa a ser feita no banco.
--
-- `has_critical` tambem vem do banco: antes dependia de as linhas criticas
-- estarem dentro da mesma janela truncada.

CREATE OR REPLACE FUNCTION public.driver_incident_stats(p_driver_id uuid)
RETURNS TABLE (total bigint, has_critical boolean)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
  SELECT
    count(*) AS total,
    coalesce(bool_or(i.severity IN ('CRITICAL', 'HIGH')), false) AS has_critical
  FROM public.driver_incidents i
  WHERE i.driver_id = p_driver_id
    AND i.resolved = false;
$fn$;

COMMENT ON FUNCTION public.driver_incident_stats(uuid) IS
  'Contagem de incidentes abertos e flag de severidade alta/critica por motorista. '
  'Existe porque contar linhas no cliente trunca em db-max-rows e subestima o risco.';

-- So o service_role (edge evaluate-driver) e o proprio motorista precisam disto.
REVOKE ALL ON FUNCTION public.driver_incident_stats(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.driver_incident_stats(uuid) TO service_role;

-- Guarda de contrato: se alguem trocar o nome/assinatura, o edge quebra em
-- runtime sem barulho. A checagem falha a migration aqui.
DO $chk$
BEGIN
  IF to_regprocedure('public.driver_incident_stats(uuid)') IS NULL THEN
    RAISE EXCEPTION 'driver_incident_stats(uuid) nao foi criada';
  END IF;
END
$chk$;
