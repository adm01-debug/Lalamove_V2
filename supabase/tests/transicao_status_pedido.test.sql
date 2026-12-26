-- public.aplicar_transicao_status_pedido (lalamove-webhook).
-- Carregado por run.sh num banco proprio, logo depois da migration real
-- 20261226161603: o stub de 00_stubs.sql tem `status text` e nao tem as colunas
-- de historico, e aqui o enum de producao importa.

\set ON_ERROR_STOP on

CREATE TYPE public.order_status AS ENUM
  ('PENDING','MATCHED','ON_GOING','PICKED_UP','COMPLETED','CANCELLED','REJECTED','EXPIRED');

CREATE TABLE public.lalamove_orders (
  id uuid PRIMARY KEY,
  status public.order_status NOT NULL,
  lalamove_status text,
  actual_delivery timestamptz,
  updated_at timestamptz NOT NULL DEFAULT '2000-01-01'
);

CREATE TABLE public.lalamove_status_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.lalamove_orders(id),
  status text NOT NULL,
  old_status text,
  change_reason text,
  metadata jsonb DEFAULT '{}'
);

INSERT INTO public.lalamove_orders (id, status, lalamove_status)
VALUES ('00000000-0000-0000-0000-00000000000a', 'ON_GOING', 'ON_GOING');

DO $t$
DECLARE
  v_id  uuid := '00000000-0000-0000-0000-00000000000a';
  v_o   public.lalamove_orders%ROWTYPE;
  v_h   public.lalamove_status_history%ROWTYPE;
  v_sig text := 'public.aplicar_transicao_status_pedido(uuid, text, text, text, text, jsonb)';
BEGIN
  -- Caso 1: aplica status e historico juntos; status cru vazio nao apaga o anterior.
  IF NOT public.aplicar_transicao_status_pedido(v_id, 'ON_GOING', 'PICKED_UP', NULL, 'Webhook: X', NULL) THEN
    RAISE EXCEPTION 'FALHOU: transicao valida nao aplicou';
  END IF;
  SELECT * INTO v_o FROM public.lalamove_orders WHERE id = v_id;
  SELECT * INTO v_h FROM public.lalamove_status_history WHERE order_id = v_id;
  IF v_o.status <> 'PICKED_UP' OR v_o.lalamove_status <> 'ON_GOING' OR v_o.actual_delivery IS NOT NULL
     OR v_o.updated_at = '2000-01-01' THEN
    RAISE EXCEPTION 'FALHOU: pedido ficou %', v_o;
  END IF;
  IF v_h.status <> 'PICKED_UP' OR v_h.old_status <> 'ON_GOING' OR v_h.change_reason <> 'Webhook: X'
     OR v_h.metadata <> '{}'::jsonb THEN
    RAISE EXCEPTION 'FALHOU: historico ficou %', v_h;
  END IF;
  RAISE NOTICE 'ok: caso 1 - status e historico gravados';

  -- Caso 2: guarda de concorrencia (status lido ja mudou) nao escreve nada.
  IF public.aplicar_transicao_status_pedido(v_id, 'ON_GOING', 'CANCELLED', NULL, 'Webhook: Y', '{}') THEN
    RAISE EXCEPTION 'FALHOU: aplicou sobre status que ja tinha mudado';
  END IF;
  IF (SELECT status FROM public.lalamove_orders WHERE id = v_id) <> 'PICKED_UP'
     OR (SELECT count(*) FROM public.lalamove_status_history) <> 1 THEN
    RAISE EXCEPTION 'FALHOU: recusa deixou rastro';
  END IF;
  RAISE NOTICE 'ok: caso 2 - status esperado divergente devolve false';

  -- Caso 3: historico falhando desfaz o status (a causa do item).
  ALTER TABLE public.lalamove_status_history ADD CONSTRAINT quebra CHECK (status <> 'COMPLETED');
  BEGIN
    PERFORM public.aplicar_transicao_status_pedido(v_id, 'PICKED_UP', 'COMPLETED', 'COMPLETED', 'Webhook: Z', '{}');
    RAISE EXCEPTION 'FALHOU: insert de historico deveria ter estourado';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  SELECT * INTO v_o FROM public.lalamove_orders WHERE id = v_id;
  IF v_o.status <> 'PICKED_UP' OR v_o.actual_delivery IS NOT NULL OR v_o.lalamove_status <> 'ON_GOING' THEN
    RAISE EXCEPTION 'FALHOU: status ficou sem historico: %', v_o;
  END IF;
  ALTER TABLE public.lalamove_status_history DROP CONSTRAINT quebra;
  RAISE NOTICE 'ok: caso 3 - falha no historico desfaz o status';

  -- Caso 4: entrega grava actual_delivery e o status cru.
  PERFORM public.aplicar_transicao_status_pedido(v_id, 'PICKED_UP', 'COMPLETED', 'COMPLETED', 'Webhook: Z', '{"a":1}');
  SELECT * INTO v_o FROM public.lalamove_orders WHERE id = v_id;
  IF v_o.status <> 'COMPLETED' OR v_o.actual_delivery IS NULL OR v_o.lalamove_status <> 'COMPLETED' THEN
    RAISE EXCEPTION 'FALHOU: entrega ficou %', v_o;
  END IF;
  RAISE NOTICE 'ok: caso 4 - COMPLETED grava actual_delivery';

  -- Caso 5: so service_role executa; search_path fixo.
  IF has_function_privilege('anon', v_sig, 'EXECUTE')
     OR has_function_privilege('authenticated', v_sig, 'EXECUTE')
     OR NOT has_function_privilege('service_role', v_sig, 'EXECUTE') THEN
    RAISE EXCEPTION 'FALHOU: privilegios errados em %', v_sig;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_proc WHERE oid = v_sig::regprocedure
                    AND prosecdef AND proconfig @> ARRAY['search_path=public, pg_temp']) THEN
    RAISE EXCEPTION 'FALHOU: funcao sem SECURITY DEFINER/search_path fixo';
  END IF;
  RAISE NOTICE 'ok: caso 5 - anon/authenticated sem EXECUTE';
END $t$;
