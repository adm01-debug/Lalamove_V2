-- Arquivo restaurado do original 20270109090000, que ja foi aplicado em producao
-- (supabase_migrations.schema_migrations tem a versao 20270109090000) mas nunca chegou
-- na main. Reemitido com versao nova apenas para o repo voltar a descrever o
-- banco; o conteudo abaixo e idempotente e nao muda nada ao rodar de novo.
--
-- Item 841 (auditoria de 14/12), complemento: `delay_minutes` dos pedidos que
-- foram entregues ANTES do trigger existir.
--
-- Medido em producao (18/12/2026):
--   * 16 pedidos com `actual_delivery` preenchido;
--   * `delay_minutes` preenchido em 0 deles.
--
-- Causa: a migration 20270104000100 criou o trigger
-- trg_prazo_do_pedido_bu, mas o backfill dela so cobriu os pedidos que nao
-- tinham prazo nenhum (`scheduled_at`/`estimated_delivery` nulos). Os pedidos
-- que ja tinham `actual_delivery` E prazo ficaram com `delay_minutes` NULL para
-- sempre — o trigger nunca dispara sem um UPDATE novo na linha. Resultado:
-- `src/lib/onTimeRate.ts`, `get_sla_metrics` e os relatorios leem NULL e
-- classificam esses pedidos como "sem dado", nunca como no prazo ou atrasado.
--
-- ---------------------------------------------------------------------------
-- PARTE 1 - o CHECK que contradiz o trigger
-- ---------------------------------------------------------------------------
-- A migration 20260712110909 criou
--   CHECK (delay_minutes IS NULL OR delay_minutes >= 0)
-- A migration 20270104000100 (depois) fez o trigger gravar
--   round((actual_delivery - prazo) / 60)
-- que fica NEGATIVO sempre que a entrega e adiantada. Como o trigger roda
-- BEFORE INSERT OR UPDATE, todo pedido entregue antes do prazo passou a
-- estourar o constraint.
--
-- Reproduzido em producao (18/12/2026), em BEGIN/Rollback:
--   * INSERT de pedido entregue 2h adiantado -> 23514 delay_nonneg (-120);
--   * UPDATE da realizacao para antes do prazo -> 23514 delay_nonneg;
--   * UPDATE em pedido ja adiantado sem mexer em data -> passa (o trigger so
--     recalcula quando a data muda; por isso os 4 adiantados atuais existem).
--
-- O sinal negativo e o contrato real do sistema:
-- `src/hooks/advancedReports/resumos.ts:220` e `get_sla_metrics` decidem
-- pontualidade com `delay_minutes <= 0`, e `0` e "entregue no minuto exato",
-- nao "adiantado". O constraint nasceu antes de a coluna ganhar esse
-- significado, entao a correcao e afrouxa-lo, nao inverter o sinal.
ALTER TABLE public.lalamove_orders
  DROP CONSTRAINT IF EXISTS lalamove_orders_delay_nonneg;
ALTER TABLE public.lalamove_orders
  DROP CONSTRAINT IF EXISTS lalamove_orders_delay_plausivel;
ALTER TABLE public.lalamove_orders
  ADD CONSTRAINT lalamove_orders_delay_plausivel
  CHECK (delay_minutes IS NULL OR (delay_minutes > -525600 AND delay_minutes < 525600));

-- ---------------------------------------------------------------------------
-- PARTE 2 - backfill dos 16 entregues antes do trigger
-- ---------------------------------------------------------------------------
-- Mesma regra do trigger (prazo = estimated_delivery, caindo para scheduled_at
-- quando o ETA nao existir; negativo = adiantado, positivo = atrasado).
-- Nao inventa dado: sem `actual_delivery` ou sem prazo, continua NULL.
--
-- Idempotente: o WHERE exige `delay_minutes IS NULL`, entao rodar de novo nao
-- muda nada.
UPDATE public.lalamove_orders
   SET delay_minutes = round(
         EXTRACT(EPOCH FROM (actual_delivery - COALESCE(estimated_delivery, scheduled_at))) / 60.0
       )::integer
 WHERE actual_delivery IS NOT NULL
   AND COALESCE(estimated_delivery, scheduled_at) IS NOT NULL
   AND delay_minutes IS NULL;

-- ---------------------------------------------------------------------------
-- PARTE 3 - trava a regressao
-- ---------------------------------------------------------------------------
-- Guarda o contrato que o CHECK antigo quebrava: entrega adiantada grava
-- negativo. Roda numa transacao que desfaz tudo no fim, entao nao deixa linha.
DO $$
DECLARE
  v_delay integer;
BEGIN
  BEGIN
    INSERT INTO public.lalamove_orders (
      lalamove_id, customer_name, pickup_address, delivery_address,
      scheduled_at, estimated_delivery, actual_delivery, status
    ) VALUES (
      'MIG-20270109090000-SELFTEST', 'selftest', 'A', 'B',
      now() + interval '2 hours', now() + interval '2 hours', now(), 'COMPLETED'
    )
    RETURNING delay_minutes INTO v_delay;

    IF v_delay IS NULL OR v_delay >= 0 THEN
      RAISE EXCEPTION 'selftest: entrega adiantada deveria gravar negativo, veio %', v_delay;
    END IF;

    RAISE EXCEPTION USING MESSAGE = 'selftest-ok', ERRCODE = 'P0001';
  EXCEPTION
    WHEN SQLSTATE 'P0001' THEN
      IF SQLERRM <> 'selftest-ok' THEN
        RAISE;
      END IF;
  END;
END
$$;
