-- Item 841 da auditoria de 14/12: pontualidade e SLA nunca tinham prazo.
--
-- `lalamove_orders.estimated_delivery`, `scheduled_at` e `delay_minutes` sao
-- lidos por src/lib/onTimeRate.ts, pela RPC get_sla_metrics e pelos relatorios,
-- mas nenhum caminho gravava neles. A versao original desta migration
-- (20261231150000_etapa_do_pedido_grava_prazo.sql) foi aplicada direto no banco
-- e ficou orfa: o arquivo nao entrou no repositorio (ver
-- supabase/migrations/_superseded/README.md). Esta migration reconstroi o mesmo
-- comportamento, a partir da definicao que esta viva em producao, e garante os
-- gatilhos existirem.
--
-- Regras (fonte unica dos tres campos):
--   * INSERT: `estimated_delivery` = `scheduled_at` quando o prazo contratado so
--     existe em `scheduled_at`; sem prazo nenhum, `delay_minutes` fica NULL e o
--     pedido nao entra no denominador ? nao vira "atrasado".
--   * UPDATE de `estimated_delivery` / `scheduled_at` / `actual_delivery`:
--     `delay_minutes` = minutos entre o prazo vigente e `actual_delivery`,
--     positivo = atraso, negativo = adiantado; NULL enquanto nao houver entrega.
--   * Os demais UPDATE saem cedo, sem recalcular.
--
-- Idempotente: CREATE OR REPLACE da funcao e DROP TRIGGER IF EXISTS antes do
-- CREATE TRIGGER, entao nao depende do estado em que o ambiente esteja.
-- Nenhuma linha existente e alterada; o historico ja gravado permanece.
--
-- Reverter:
--   DROP TRIGGER IF EXISTS trg_prazo_do_pedido_bi ON public.lalamove_orders;
--   DROP TRIGGER IF EXISTS trg_prazo_do_pedido_bu ON public.lalamove_orders;
--   DROP FUNCTION IF EXISTS public.prazo_do_pedido_antes_de_gravar();

CREATE OR REPLACE FUNCTION public.prazo_do_pedido_antes_de_gravar()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_prazo timestamptz;
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.estimated_delivery := COALESCE(NEW.estimated_delivery, NEW.scheduled_at);
  ELSIF NEW.actual_delivery IS NOT DISTINCT FROM OLD.actual_delivery
    AND NEW.estimated_delivery IS NOT DISTINCT FROM OLD.estimated_delivery
    AND NEW.scheduled_at IS NOT DISTINCT FROM OLD.scheduled_at THEN
    RETURN NEW;
  END IF;

  v_prazo := COALESCE(NEW.estimated_delivery, NEW.scheduled_at);
  IF NEW.actual_delivery IS NOT NULL AND v_prazo IS NOT NULL THEN
    NEW.delay_minutes := round(EXTRACT(EPOCH FROM (NEW.actual_delivery - v_prazo)) / 60.0)::integer;
  END IF;
  RETURN NEW;
END;
$fn$;

DROP TRIGGER IF EXISTS trg_prazo_do_pedido_bi ON public.lalamove_orders;
CREATE TRIGGER trg_prazo_do_pedido_bi
  BEFORE INSERT ON public.lalamove_orders
  FOR EACH ROW EXECUTE FUNCTION public.prazo_do_pedido_antes_de_gravar();

DROP TRIGGER IF EXISTS trg_prazo_do_pedido_bu ON public.lalamove_orders;
CREATE TRIGGER trg_prazo_do_pedido_bu
  BEFORE UPDATE ON public.lalamove_orders
  FOR EACH ROW EXECUTE FUNCTION public.prazo_do_pedido_antes_de_gravar();

COMMENT ON FUNCTION public.prazo_do_pedido_antes_de_gravar() IS
  'Item 841: grava estimated_delivery a partir de scheduled_at e recalcula delay_minutes contra a Lalamove.';
