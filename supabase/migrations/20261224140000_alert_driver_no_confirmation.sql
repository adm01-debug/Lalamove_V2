-- Etapa 102 do plano de mensageria: o tipo `DRIVER_NO_CONFIRMATION` nasce no
-- painel (sinais de prazo do M2, `sendConfirmationEscalations`, e a resposta
-- "2 = problema" do `zapp-callback`). Sem linha em `alert_configurations` o
-- tipo fica fora do liga/desliga da tela e do JOIN de `get_pending_escalations`
-- (`c.alert_type = a.type AND c.is_enabled AND c.escalation_enabled`), entao o
-- operador nunca e avisado por canal — so ve o alerta se abrir o painel.
--
-- Mesmos defaults dos outros tipos ja configurados (canal whatsapp, intervalo
-- minimo de 10 min, escalonamento desligado): ligar canal/destinatario e
-- decisao de operacao na tela, nao desta migration.
INSERT INTO public.alert_configurations (
  alert_type, channel, is_enabled, name, message_template,
  min_interval_seconds, notify_whatsapp
)
VALUES (
  'DRIVER_NO_CONFIRMATION', 'whatsapp', true,
  'Motorista nao confirmou o pedido',
  'Pedido {{order_ref}}: o motorista {{driver_name}} nao confirmou a atribuicao dentro do prazo. Ligue para {{driver_phone_masked}} ou troque o motorista.',
  600, true
)
ON CONFLICT (alert_type, channel) DO NOTHING;