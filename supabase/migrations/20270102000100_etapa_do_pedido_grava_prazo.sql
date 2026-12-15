-- Item 841 da auditoria de 14/12: pontualidade e SLA nunca tinham prazo.
--
-- `lalamove_orders.estimated_delivery`, `scheduled_at` e `delay_minutes` eram
-- lidos por src/lib/onTimeRate.ts, pela RPC get_sla_metrics e pelos relatorios,
-- mas NENHUM caminho gravava neles: o INSERT do pedido em lalamove-api nao os
-- preenche, e nada os atualizava quando a Lalamove devolvia o ETA.
-- Consequencia real: o painel de SLA mostrava pontualidade 0% (ou um numero
-- calculado sobre pedaco) porque o denominador "mensuravel" era zero.
--
-- Correcao no banco, numa unica fonte de verdade para os tres campos:
--   * INSERT: `estimated_delivery` = `scheduled_at` (prazo contratado no ato da
--     criacao); se `scheduled_at` tambem faltar, `delay_minutes` fica NULL e o
--     pedido nao entra no denominador — nao vira "atrasado".
--   * UPDATE de `estimated_delivery` (webhook/refresh traz o ETA da Lalamove):
--     `delay_minutes` = minutos entre o prazo novo e `actual_delivery`, positivo
--     = atraso, negativo = adiantado; NULL enquanto nao houver entrega.
--   * UPDATE de `actual_delivery` (conclusao): recalcula `delay_minutes` contra o
--     prazo vigente, e `scheduled_at` recebe a realizacao quando nunca houve
--     prazo — assim o proprio pedido passa a ser o registro do que aconteceu.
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
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.scheduled_at IS NOT NULL AND NEW.estimated_delivery IS NULL THEN
      NEW.estimated_delivery := NEW.scheduled_at;
    END IF;
    IF NEW.actual_delivery IS NOT NULL AND NEW.estimated_delivery IS NOT NULL THEN
      NEW.delay_minutes :=
        round(EXTRACT(EPOCH FROM (NEW.actual_delivery - NEW.estimated_delivery)) / 60.0)::integer;
    END IF;
    RETURN NEW;
  END IF;

  -- Conclusao sem prazo nunca registrado: a realizacao vira o registro.
  IF NEW.actual_delivery IS NOT NULL
     AND NEW.actual_delivery IS DISTINCT FROM OLD.actual_delivery
     AND NEW.estimated_delivery IS NULL
     AND NEW.scheduled_at IS NULL THEN
    NEW.scheduled_at := NEW.actual_delivery;
  END IF;

  IF NEW.actual_delivery IS NOT NULL
     AND (NEW.actual_delivery IS DISTINCT FROM OLD.actual_delivery
          OR NEW.estimated_delivery IS DISTINCT FROM OLD.estimated_delivery
          OR NEW.scheduled_at IS DISTINCT FROM OLD.scheduled_at) THEN
    IF COALESCE(NEW.estimated_delivery, NEW.scheduled_at) IS NOT NULL THEN
      NEW.delay_minutes := round(
        EXTRACT(EPOCH FROM (
          NEW.actual_delivery - COALESCE(NEW.estimated_delivery, NEW.scheduled_at)
        )) / 60.0
      )::integer;
    END IF;
  END IF;

  RETURN NEW;
END;
$fn$;

COMMENT ON FUNCTION public.prazo_do_pedido_antes_de_gravar() IS
  'Item 841: mantem estimated_delivery, scheduled_at e delay_minutes coerentes com as datas reais do pedido.';

REVOKE ALL ON FUNCTION public.prazo_do_pedido_antes_de_gravar() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_prazo_do_pedido_bi ON public.lalamove_orders;
CREATE TRIGGER trg_prazo_do_pedido_bi
  BEFORE INSERT ON public.lalamove_orders
  FOR EACH ROW EXECUTE FUNCTION public.prazo_do_pedido_antes_de_gravar();

DROP TRIGGER IF EXISTS trg_prazo_do_pedido_bu ON public.lalamove_orders;
CREATE TRIGGER trg_prazo_do_pedido_bu
  BEFORE UPDATE ON public.lalamove_orders
  FOR EACH ROW EXECUTE FUNCTION public.prazo_do_pedido_antes_de_gravar();

-- Pedidos ja concluidos sem prazo nenhum: sem isso continuariam fora do
-- denominador para sempre. `scheduled_at` recebe a realizacao (mesma regra
-- acima) e o atraso fica NULL por nao haver prazo contratado.
UPDATE public.lalamove_orders
   SET scheduled_at = actual_delivery
 WHERE actual_delivery IS NOT NULL
   AND scheduled_at IS NULL
   AND estimated_delivery IS NULL;
