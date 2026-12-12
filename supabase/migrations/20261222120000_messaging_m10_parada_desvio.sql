-- Etapa 110: M10 tambem pergunta o motivo em parada longa e desvio.
--
-- As rotas de DRIVER_STOPPED e ROUTE_DEVIATION ja existiam desde a
-- 20261126120000, mas sem template de corpo o despacho nao teria o que enviar.
-- A pergunta e a mesma do M10 de atraso (o evento muda o gatilho, nao a
-- conversa), mas a chave precisa ser propria: `message_templates_active_key_idx`
-- aceita uma unica versao ativa por (key, channel).
INSERT INTO public.message_templates
  (key, event, role, channel, body, variables, max_length, version, is_active)
VALUES
  ('M10_PARADA', 'DRIVER_STOPPED', 'driver', 'whatsapp', E'Esta tudo bem com o pedido {{order_number}}?\n1 = transito\n2 = problema no veiculo\n3 = endereco errado', ARRAY['order_number']::text[], NULL, 1, true),
  ('M10_PARADA', 'DRIVER_STOPPED', 'driver', 'sms', E'Promo Brindes: tudo bem no pedido {{order_number}}? 1=transito 2=veiculo 3=endereco', ARRAY['order_number']::text[], 160, 1, true),
  ('M10_DESVIO', 'ROUTE_DEVIATION', 'driver', 'whatsapp', E'Esta tudo bem com o pedido {{order_number}}?\n1 = transito\n2 = problema no veiculo\n3 = endereco errado', ARRAY['order_number']::text[], NULL, 1, true),
  ('M10_DESVIO', 'ROUTE_DEVIATION', 'driver', 'sms', E'Promo Brindes: tudo bem no pedido {{order_number}}? 1=transito 2=veiculo 3=endereco', ARRAY['order_number']::text[], 160, 1, true)
ON CONFLICT (key, channel, version) DO NOTHING;
