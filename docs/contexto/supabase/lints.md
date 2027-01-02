# Lints de segurança e performance

Verificações objetivas feitas no catálogo. Um agente deve ler isto antes de propor mudanças em RLS, functions ou índices.

| severidade | código | objeto | detalhe |
|---|---|---|---|
| ALTA | view_security_definer | public.alert_configurations_operator_view | View em public sem security_invoker: executa como owner e ignora RLS das tabelas base. |
| ALTA | view_security_definer | public.alerts_sent_operator_view | View em public sem security_invoker: executa como owner e ignora RLS das tabelas base. |
| ALTA | view_security_definer | public.drivers_safe_view | View em public sem security_invoker: executa como owner e ignora RLS das tabelas base. |
| ALTA | view_security_definer | public.lalamove_stops_operator_view | View em public sem security_invoker: executa como owner e ignora RLS das tabelas base. |
| ALTA | view_security_definer | public.notification_messages_operator_view | View em public sem security_invoker: executa como owner e ignora RLS das tabelas base. |
| ALTA | view_security_definer | public.orders_operator_view | View em public sem security_invoker: executa como owner e ignora RLS das tabelas base. |
| ALTA | view_security_definer | public.orders_safe_view | View em public sem security_invoker: executa como owner e ignora RLS das tabelas base. |
| ALTA | view_security_definer | public.promo_corridas_a_vincular | View em public sem security_invoker: executa como owner e ignora RLS das tabelas base. |
| MÉDIA | rls_no_policies | public.bitrix24_legado_arquivado | RLS ligado sem policies: inacessível via API (só service_role). |
| MÉDIA | rls_no_policies | public.contratos_produzidos | RLS ligado sem policies: inacessível via API (só service_role). |
| MÉDIA | rls_no_policies | public.edge_secrets | RLS ligado sem policies: inacessível via API (só service_role). |
| MÉDIA | rls_no_policies | public.evento_destinos | RLS ligado sem policies: inacessível via API (só service_role). |
| MÉDIA | rls_no_policies | public.evento_inbox | RLS ligado sem policies: inacessível via API (só service_role). |
| MÉDIA | rls_no_policies | public.evento_inbox_erros | RLS ligado sem policies: inacessível via API (só service_role). |
| MÉDIA | rls_no_policies | public.evento_publicacao_falha | RLS ligado sem policies: inacessível via API (só service_role). |
| MÉDIA | rls_no_policies | public.geo_cache | RLS ligado sem policies: inacessível via API (só service_role). |
| MÉDIA | rls_no_policies | public.lalamove_uapi_sessions | RLS ligado sem policies: inacessível via API (só service_role). |
| MÉDIA | rls_no_policies | public.lalamove_uapi_statement_item | RLS ligado sem policies: inacessível via API (só service_role). |
| MÉDIA | rls_no_policies | public.outbox | RLS ligado sem policies: inacessível via API (só service_role). |
| MÉDIA | rls_no_policies | public.outbox_entregas | RLS ligado sem policies: inacessível via API (só service_role). |
| MÉDIA | rls_no_policies | public.promo_corrida_do_loggi | RLS ligado sem policies: inacessível via API (só service_role). |
| BAIXA | fk_without_index | public.lalamove_quotations.lalamove_quotations_created_by_fkey | FK sem índice nas colunas ['created_by']: joins e DELETE/UPDATE na tabela pai ficam lentos. |
| BAIXA | fk_without_index | public.lalamove_quotations.lalamove_quotations_order_id_fkey | FK sem índice nas colunas ['order_id']: joins e DELETE/UPDATE na tabela pai ficam lentos. |
| BAIXA | policy_auth_fn_not_wrapped | public.drivers.Managers can insert drivers | Policy chama auth.uid()/jwt() sem `(select ...)`: é reavaliada por linha; envolva em subselect. |
| BAIXA | policy_auth_fn_not_wrapped | public.drivers.Managers can update drivers | Policy chama auth.uid()/jwt() sem `(select ...)`: é reavaliada por linha; envolva em subselect. |
| BAIXA | policy_auth_fn_not_wrapped | public.lalamove_cotacao_ref.lalamove_cotacao_ref_leitura_autenticada | Policy chama auth.uid()/jwt() sem `(select ...)`: é reavaliada por linha; envolva em subselect. |
| BAIXA | policy_auth_fn_not_wrapped | public.lalamove_orders.Operators can update orders | Policy chama auth.uid()/jwt() sem `(select ...)`: é reavaliada por linha; envolva em subselect. |
| BAIXA | policy_auth_fn_not_wrapped | public.lalamove_stops.Managers can update stops | Policy chama auth.uid()/jwt() sem `(select ...)`: é reavaliada por linha; envolva em subselect. |
| BAIXA | policy_auth_fn_not_wrapped | public.lalamove_uapi_write_queue.Operational roles can view uapi write queue | Policy chama auth.uid()/jwt() sem `(select ...)`: é reavaliada por linha; envolva em subselect. |
| BAIXA | policy_auth_fn_not_wrapped | public.tracking_events_y2027m03.Operational roles can view tracking | Policy chama auth.uid()/jwt() sem `(select ...)`: é reavaliada por linha; envolva em subselect. |
| BAIXA | policy_auth_fn_not_wrapped | public.ui_navigation_events.Navegacao: leitura para admin | Policy chama auth.uid()/jwt() sem `(select ...)`: é reavaliada por linha; envolva em subselect. |
| BAIXA | policy_auth_fn_not_wrapped | public.user_roles.MFA admins can delete roles | Policy chama auth.uid()/jwt() sem `(select ...)`: é reavaliada por linha; envolva em subselect. |
| BAIXA | policy_auth_fn_not_wrapped | public.user_roles.MFA admins can insert roles | Policy chama auth.uid()/jwt() sem `(select ...)`: é reavaliada por linha; envolva em subselect. |
| BAIXA | policy_auth_fn_not_wrapped | public.user_roles.MFA admins can update roles | Policy chama auth.uid()/jwt() sem `(select ...)`: é reavaliada por linha; envolva em subselect. |
| INFO | rpc_anon_executable | public.check_login_lockout_v2() | SECURITY DEFINER chamável via RPC por anon (sem login): roda com privilégios do owner. Confirme que é intencional (Supabase dá EXECUTE a anon por padrão; revogue se não for API pública). |
| INFO | rpc_anon_executable | public.check_login_lockout_v2(p_email text, p_ip_address inet) | SECURITY DEFINER chamável via RPC por anon (sem login): roda com privilégios do owner. Confirme que é intencional (Supabase dá EXECUTE a anon por padrão; revogue se não for API pública). |
