-- Etapas 129 e 141 -- alerta operacional de mensageria avisa a operacao.
--
-- Dois defeitos se somavam:
--   1. `ops-alerts.ts` so gravava em `alerts`: o alerta aparecia no painel e
--      parava ali (o mesmo buraco corrigido em
--      20261203230000_alertas_seguranca_enfileiram_entrega.sql nos triggers de
--      webhook). Agora `check-driver-alerts` chama `add_job('notification', ...)`
--      depois de cada insert.
--   2. Mesmo com o job na fila, `send-notification` bloqueia a entrega quando o
--      tipo tem linha em `alert_configurations` e nenhuma com
--      `is_enabled AND notify_whatsapp`. Sem esta migration o aviso novo cairia
--      no mesmo silencio dos alertas internos desligados.
--
-- `recipients`/`whatsapp_numbers` ficam vazios de proposito: o numero da
-- operacao e preenchido em /alert-configurations. Vazio = alerta visivel no
-- painel, sem envio (nada vaza para telefone errado).
--
-- `message_template` NULL: `send-notification` usa a mensagem montada por
-- `ops-alerts.ts` (que ja traz percentual, mes e contagem) em vez de renderizar
-- um texto com {{placeholders}} sem valor.

INSERT INTO public.alert_configurations (
  alert_type,
  channel,
  is_enabled,
  notify_whatsapp,
  min_interval_seconds,
  recipients
)
VALUES
  ('MESSAGING_BUDGET_WARNING', 'whatsapp', true, true, 3600, '{}'),
  ('MESSAGING_BUDGET_EXCEEDED', 'whatsapp', true, true, 3600, '{}'),
  ('MESSAGING_FAILURE_RATE', 'whatsapp', true, true, 1800, '{}'),
  ('MESSAGING_CALLBACK_STUCK', 'whatsapp', true, true, 1800, '{}'),
  ('MESSAGING_CHANNEL_DOWN', 'whatsapp', true, true, 900, '{}')
ON CONFLICT (alert_type, channel) DO NOTHING;
