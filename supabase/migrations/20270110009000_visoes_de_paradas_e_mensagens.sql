-- Visoes de leitura para as telas: paradas do pedido e livro de mensagens. Seguem
-- `orders_operator_view` e `drivers_safe_view`: telefone inteiro para administrador e
-- gerente, mascarado para os demais papeis que ja leem essas tabelas.
-- So acrescenta: nenhuma tabela, dado ou permissao existente muda.
-- Rodar de novo da o mesmo resultado. Volta: supabase/rollbacks/, mesmo nome.

CREATE OR REPLACE VIEW public.lalamove_stops_operator_view WITH (security_invoker = false) AS
 SELECT s.id, s.order_id, s.stop_index, s.stop_id, s.address, s.latitude, s.longitude,
        s.contact_name,
        CASE
          WHEN s.contact_phone IS NULL THEN NULL
          WHEN has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) THEN s.contact_phone
          ELSE '***RESTRITO***'::text
        END AS contact_phone,
        s.remarks, s.arrived_at, s.completed_at, s.created_at,
        s.pod_status, s.pod_image_url, s.pod_delivered_at,
        s.place_id, s.address_components, s.geocode_precision, s.geocode_match_confidence
   FROM public.lalamove_stops s
  WHERE has_role(auth.uid(), 'admin'::app_role)
     OR has_role(auth.uid(), 'manager'::app_role)
     OR has_role(auth.uid(), 'operator'::app_role);

COMMENT ON VIEW public.lalamove_stops_operator_view IS
  'Paradas do pedido para as telas; telefone inteiro so para administrador e gerente.';

CREATE OR REPLACE VIEW public.notification_messages_operator_view WITH (security_invoker = false) AS
 SELECT m.id, m.alert_id, m.order_id, m.driver_id, m.stop_id, m.event, m.role, m.direction,
        m.channel, m.provider,
        CASE
          WHEN m.recipient_phone IS NULL THEN NULL
          WHEN has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) THEN m.recipient_phone
          ELSE '***RESTRITO***'::text
        END AS recipient_phone,
        m.client_message_id, m.provider_message_id, m.template_key, m.template_version,
        -- O texto leva o contato da coleta e da entrega ("Nome - telefone").
        CASE
          WHEN has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) THEN m.body_preview
          ELSE regexp_replace(
                 m.body_preview,
                 '(?<!\d)(\+?55[\s.-]?)?\(?\d{2}\)?[\s.-]?9?[\s.-]?\d{4}[\s.-]?\d{4}(?!\d)',
                 '***RESTRITO***', 'g')
        END AS body_preview,
        m.status, m.error_code, m.attempt, m.fallback_of, m.cost_cents, m.segments,
        m.provider_sequence, m.occurred_at, m.sent_at, m.delivered_at, m.read_at,
        m.failed_at, m.expires_at,
        -- Para os demais papeis, so as chaves que as telas usam: o resto pode trazer o retorno
        -- cru do provedor.
        CASE
          WHEN has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) THEN m.metadata
          ELSE (SELECT COALESCE(jsonb_object_agg(e.chave, e.valor), '{}'::jsonb)
                  FROM jsonb_each(CASE WHEN jsonb_typeof(m.metadata) = 'object' THEN m.metadata END) e(chave, valor)
                 WHERE e.chave IN ('source', 'reason', 'operator_id', 'state', 'instance'))
        END AS metadata,
        m.created_at, m.updated_at
   FROM public.notification_messages m
  WHERE has_role(auth.uid(), 'admin'::app_role)
     OR has_role(auth.uid(), 'manager'::app_role)
     OR has_role(auth.uid(), 'operator'::app_role);

COMMENT ON VIEW public.notification_messages_operator_view IS
  'Livro de mensagens para as telas; telefone inteiro so para administrador e gerente.';

REVOKE ALL ON public.lalamove_stops_operator_view FROM anon, authenticated;
REVOKE ALL ON public.notification_messages_operator_view FROM anon, authenticated;
GRANT SELECT ON public.lalamove_stops_operator_view TO authenticated;
GRANT SELECT ON public.notification_messages_operator_view TO authenticated;

-- Confere o resultado na mesma transacao: qualquer sobra desfaz tudo.
DO $$
DECLARE
  visao text;
  papel text;
BEGIN
  FOREACH visao IN ARRAY ARRAY['public.lalamove_stops_operator_view', 'public.notification_messages_operator_view'] LOOP
    IF NOT has_table_privilege('authenticated', visao, 'SELECT') OR has_table_privilege('anon', visao, 'SELECT') THEN
      RAISE EXCEPTION '%: leitura fora do esperado', visao;
    END IF;
    FOREACH papel IN ARRAY ARRAY['anon', 'authenticated'] LOOP
      IF has_table_privilege(papel, visao, 'INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER')
         OR has_any_column_privilege(papel, visao, 'INSERT, UPDATE, REFERENCES') THEN
        RAISE EXCEPTION '%: % tem mais que leitura', visao, papel;
      END IF;
    END LOOP;
  END LOOP;
END
$$;
