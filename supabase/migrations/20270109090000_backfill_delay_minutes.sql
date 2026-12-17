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
-- sempre — e o trigger nunca dispara sem um UPDATE novo na linha. Resultado:
-- `src/lib/onTimeRate.ts`, `get_sla_metrics` e os relatorios leem NULL e
-- classificam esses pedidos como "sem dado", nunca como no prazo ou atrasado.
--
-- A regra aqui e exatamente a do trigger (prazo = estimated_delivery, caindo
-- para scheduled_at quando o ETA nao existir; positivo = atraso em minutos).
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
