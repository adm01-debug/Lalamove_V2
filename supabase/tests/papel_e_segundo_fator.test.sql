-- E166: cancelar/editar pedido, editar/aprovar motorista e configurar exigem papel E segundo
-- fator (2FA) no banco. Cada papel roda como o usuario logado roda: SET ROLE authenticated com
-- a sessao de teste. Espera, por caso: RECUSA (42501 ou 0 linha alterada) ou PASSA (linha
-- alterada). O teste imprime uma linha por caso e falha se qualquer um sair diferente.
\if :{?RUN_TX}
  \ir papel_e_segundo_fator.tx_ini.sql
\endif
\set QUIET on
\set ON_ERROR_STOP off
\pset format unaligned
\pset tuples_only on
CREATE TEMP TABLE f164 (ordem serial, caso text, papel text, aal text, via text, resultado text, det text);
GRANT ALL ON f164 TO PUBLIC;

CREATE FUNCTION pg_temp.tenta(p_caso text, p_papel text, p_aal text, p_via text, p_sql text, p_espera text) RETURNS void
LANGUAGE plpgsql AS $f$
DECLARE
  v_n integer;
  v_msg text := 'ok';
  v_res text;
  v_fila text := split_part(p_espera, ' ', 1);
  v_esper text := coalesce(nullif(split_part(p_espera, ' ', 2), ''), p_espera);
BEGIN
  IF p_papel <> 'servidor' THEN
    DELETE FROM public.user_roles WHERE user_id = '00000000-0000-0000-0000-00000000aaaa';
  END IF;
  IF p_papel IN ('admin', 'manager', 'operator', 'viewer') THEN
    INSERT INTO public.user_roles (user_id, role, is_active) VALUES ('00000000-0000-0000-0000-00000000aaaa', p_papel::app_role, true);
  END IF;
  PERFORM set_config('request.jwt.claims', CASE WHEN p_papel = 'anonimo' THEN '{}' ELSE json_build_object('sub', '00000000-0000-0000-0000-00000000aaaa', 'aal', p_aal, 'role', 'authenticated')::text END, true);
  INSERT INTO f164 (caso, papel, aal, via, resultado, det) VALUES (p_caso, p_papel, p_aal, p_via, 'erro', '?');
  BEGIN
    IF p_via = 'rpc' THEN
      IF p_papel = 'servidor' THEN
        PERFORM set_config('request.jwt.claims', '', true);
        EXECUTE 'SET LOCAL ROLE service_role';
      ELSE
        EXECUTE 'SET LOCAL ROLE authenticated';
      END IF;
      IF p_sql LIKE '%REJEITAR%' THEN
        EXECUTE 'SELECT public.rejeitar_motorista_da_fila($1, $2)' USING ('00000000-0000-0000-0000-00000000' || v_fila)::uuid, 'teste';
      ELSIF p_sql LIKE '%CLASSIFICAR%' THEN
        EXECUTE 'SELECT public.classificar_motorista_da_fila($1, $2::approval_status, $3::driver_status, $4, $5, $6, $7, $8)' USING ('00000000-0000-0000-0000-00000000' || v_fila)::uuid, 'APPROVED', 'WHITELIST', 'LOW', 10::numeric, 'teste', NULL::text, true;
      ELSIF p_sql LIKE '%APROVAR%' THEN
        EXECUTE 'SELECT public.aprovar_motorista_da_fila($1, $2)' USING ('00000000-0000-0000-0000-00000000' || v_fila)::uuid, 'teste';
      ELSIF p_sql LIKE '%aplicar_transicao%' THEN
        EXECUTE 'SELECT public.aplicar_transicao_status_pedido($1, $2, $3, $4, $5, $6)' USING '00000000-0000-0000-0000-00000000a001'::uuid, 'ASSIGNING_DRIVER', 'CANCELLED', NULL::text, 'teste E166', '{}'::jsonb;
      ELSE
        EXECUTE 'SELECT public.guardar_telefone_digitado($1, $2, $3::integer, $4, $5)' USING '00000000-0000-0000-0000-00000000a001'::uuid, 'entrega', NULL::integer, 'Teste', '11900000000';
      END IF;
      v_msg := 'passou';
    ELSE
      IF p_papel = 'anonimo' THEN
        EXECUTE 'SET LOCAL ROLE anon';
      ELSE
        EXECUTE 'SET LOCAL ROLE authenticated';
      END IF;
      EXECUTE p_sql;
      GET DIAGNOSTICS v_n = ROW_COUNT;
      IF v_n = 0 THEN
        v_msg := 'recusado:0-linhas';
      ELSE
        v_msg := 'passou';
      END IF;
    END IF;
  EXCEPTION WHEN OTHERS THEN
    v_msg := 'recusado:' || SQLSTATE || ':' || SQLERRM;
  END;
  RESET ROLE;
  IF v_esper = 'RECUSA' THEN
    IF v_msg LIKE 'recusado:%' THEN v_res := 'PASS'; ELSE v_res := 'FALHA'; END IF;
  ELSIF v_esper = 'PASSA' THEN
    IF v_msg = 'passou' THEN v_res := 'PASS'; ELSE v_res := 'FALHA'; END IF;
  ELSE
    IF v_msg ~ '^recusado:(0-linhas|42|23)' THEN v_res := 'RECUSA'; ELSE v_res := 'ERRO'; END IF;
  END IF;
  UPDATE f164 SET resultado = v_res, det = v_msg WHERE caso = p_caso AND papel = p_papel AND aal = p_aal AND via = p_via;
END;
$f$;

-- PEDIDO ---------------------------------------------------------------
\echo '-- pedido: editar (cancelar pedido e UPDATE em lalamove_orders)'
SELECT pg_temp.tenta('editar_gerencia_aal1','manager','aal1','tabela','UPDATE public.lalamove_orders SET total_cost = total_cost WHERE id = ''00000000-0000-0000-0000-00000000a001''','RECUSA');
SELECT pg_temp.tenta('editar_operador_aal1','operator','aal1','tabela','UPDATE public.lalamove_orders SET total_cost = total_cost WHERE id = ''00000000-0000-0000-0000-00000000a001''','RECUSA');
SELECT pg_temp.tenta('editar_viewer_aal2','viewer','aal2','tabela','UPDATE public.lalamove_orders SET total_cost = total_cost WHERE id = ''00000000-0000-0000-0000-00000000a001''','RECUSA');
SELECT pg_temp.tenta('editar_sem_papel_aal2','sem_papel','aal2','tabela','UPDATE public.lalamove_orders SET total_cost = total_cost WHERE id = ''00000000-0000-0000-0000-00000000a001''','RECUSA');
SELECT pg_temp.tenta('editar_gerencia_aal2','manager','aal2','tabela','UPDATE public.lalamove_orders SET total_cost = 150 WHERE id = ''00000000-0000-0000-0000-00000000a001''','PASSA');
SELECT pg_temp.tenta('editar_operador_aal2','operator','aal2','tabela','UPDATE public.lalamove_orders SET total_cost = 160 WHERE id = ''00000000-0000-0000-0000-00000000a001''','PASSA');

\echo '-- cancelar: quem a tela chama e o servidor (service_role); os RPCs de status e telefone NAO tem EXECUTE para authenticated (conferido em producao)'
SELECT pg_temp.tenta('cancelar_authenticated_sem_execute','manager','aal2','rpc','aplicar_transicao','RECUSA');
SELECT pg_temp.tenta('telefone_authenticated_sem_execute','manager','aal2','rpc','telefone','RECUSA');
SELECT pg_temp.tenta('cancelar_servidor_aal1_rpc','servidor','aal1','rpc','aplicar_transicao','PASSA');
SELECT pg_temp.tenta('telefone_servidor_sem_claims','servidor','aal1','rpc','telefone','RECUSA');
SELECT pg_temp.tenta('telefone_gerencia_aal1_rpc','manager','aal1','rpc','telefone','RECUSA');

-- MOTORISTA ------------------------------------------------------------
\echo '-- motorista: editar cadastro (UPDATE em drivers)'
SELECT pg_temp.tenta('motorista_editar_gerencia_aal1','manager','aal1','tabela','UPDATE public.drivers SET name = name WHERE id = ''00000000-0000-0000-0000-00000000d001''','RECUSA');
SELECT pg_temp.tenta('motorista_editar_viewer_aal2','viewer','aal2','tabela','UPDATE public.drivers SET name = name WHERE id = ''00000000-0000-0000-0000-00000000d001''','RECUSA');
SELECT pg_temp.tenta('motorista_editar_sem_papel_aal2','sem_papel','aal2','tabela','UPDATE public.drivers SET name = name WHERE id = ''00000000-0000-0000-0000-00000000d001''','RECUSA');
SELECT pg_temp.tenta('motorista_editar_gerencia_aal2','manager','aal2','tabela','UPDATE public.drivers SET name = ''Motorista Um (ok)'' WHERE id = ''00000000-0000-0000-0000-00000000d001''','PASSA');

\echo '-- motorista: aprovar / rejeitar / classificar pela fila (RPC)'
SELECT pg_temp.tenta('motorista_aprovar_gerencia_aal1_rpc','manager','aal1','rpc','APROVAR','f001 RECUSA');
SELECT pg_temp.tenta('motorista_aprovar_viewer_aal2_rpc','viewer','aal2','rpc','APROVAR','f002 RECUSA');
SELECT pg_temp.tenta('motorista_aprovar_operador_aal2_rpc','operator','aal2','rpc','APROVAR','f003 RECUSA');
SELECT pg_temp.tenta('motorista_aprovar_gerencia_aal2_rpc','manager','aal2','rpc','APROVAR','f001 PASSA');
SELECT pg_temp.tenta('motorista_rejeitar_gerencia_aal1_rpc','manager','aal1','rpc','REJEITAR','f002 RECUSA');
SELECT pg_temp.tenta('motorista_classificar_gerencia_aal1_rpc','manager','aal1','rpc','CLASSIFICAR','f003 RECUSA');
SELECT pg_temp.tenta('motorista_rejeitar_viewer_aal2_rpc','viewer','aal2','rpc','REJEITAR','f002 RECUSA');
SELECT pg_temp.tenta('motorista_rejeitar_gerencia_aal2_rpc','manager','aal2','rpc','REJEITAR','f002 PASSA');
SELECT pg_temp.tenta('motorista_classificar_viewer_aal2_rpc','viewer','aal2','rpc','CLASSIFICAR','f003 RECUSA');
SELECT pg_temp.tenta('motorista_classificar_gerencia_aal2_rpc','manager','aal2','rpc','CLASSIFICAR','f003 PASSA');

-- CONFIGURAR -----------------------------------------------------------
\echo '-- configurar: permissoes (permissions) e mensageria (messaging_settings)'
SELECT pg_temp.tenta('config_permissoes_admin_aal1','admin','aal1','tabela','UPDATE public.permissions SET allowed = true WHERE id = ''00000000-0000-0000-0000-0000000000b1''','RECUSA');
SELECT pg_temp.tenta('config_permissoes_gerencia_aal2','manager','aal2','tabela','UPDATE public.permissions SET allowed = true WHERE id = ''00000000-0000-0000-0000-0000000000b1''','RECUSA');
SELECT pg_temp.tenta('config_permissoes_viewer_aal2','viewer','aal2','tabela','UPDATE public.permissions SET allowed = true WHERE id = ''00000000-0000-0000-0000-0000000000b1''','RECUSA');
SELECT pg_temp.tenta('config_permissoes_admin_aal2','admin','aal2','tabela','UPDATE public.permissions SET allowed = true WHERE id = ''00000000-0000-0000-0000-0000000000b1''','PASSA');
SELECT pg_temp.tenta('config_mensageria_admin_aal1','admin','aal1','tabela','UPDATE public.messaging_settings SET auto_notify_supplier = true WHERE id = ''00000000-0000-0000-0000-0000000000c1''','RECUSA');
SELECT pg_temp.tenta('config_mensageria_gerencia_aal2','manager','aal2','tabela','UPDATE public.messaging_settings SET auto_notify_supplier = true WHERE id = ''00000000-0000-0000-0000-0000000000c1''','RECUSA');
SELECT pg_temp.tenta('config_mensageria_viewer_aal2','viewer','aal2','tabela','UPDATE public.messaging_settings SET auto_notify_supplier = true WHERE id = ''00000000-0000-0000-0000-0000000000c1''','RECUSA');
SELECT pg_temp.tenta('config_mensageria_admin_aal2','admin','aal2','tabela','UPDATE public.messaging_settings SET auto_notify_supplier = true WHERE id = ''00000000-0000-0000-0000-0000000000c1''','PASSA');

\echo '-- anonimo tambem e recusado (nenhum direito de execucao)'
SELECT pg_temp.tenta('anonimo_pedidos','anonimo','aal2','tabela','UPDATE public.lalamove_orders SET total_cost = total_cost','RECUSA');
SELECT pg_temp.tenta('anonimo_motorista','anonimo','aal2','tabela','UPDATE public.drivers SET name = name','RECUSA');
SELECT pg_temp.tenta('anonimo_config','anonimo','aal2','tabela','UPDATE public.messaging_settings SET auto_notify_supplier = false','RECUSA');

\echo '-- RESULTADO'
SELECT lpad((row_number() OVER w)::text, 2, '0') || ' ' || rpad(caso, 40) || ' ' || rpad(papel, 10) || ' ' || rpad(aal, 5) || ' ' || rpad(via, 7) || ' ' || rpad(resultado, 6) || ' ' || det
FROM f164 WINDOW w AS (ORDER BY ordem)
ORDER BY ordem;

\echo '-- placar (falhas esperado 0)'
SELECT 'total ' || count(*) || ' | pass ' || count(*) FILTER (WHERE resultado = 'PASS') || ' | falha ' || count(*) FILTER (WHERE resultado = 'FALHA') || ' | erro ' || count(*) FILTER (WHERE resultado IN ('ERRO','erro')) FROM f164;

-- O que ficou gravado depois de tudo (so quem passou mudou).
\echo '-- estado final das tabelas'
SELECT 'orders_total_cost=' || (SELECT total_cost::text FROM public.lalamove_orders WHERE id = '00000000-0000-0000-0000-00000000a001')
    || ' drivers=' || (SELECT string_agg(name || '/' || status::text, ', ' ORDER BY name) FROM public.drivers)
    || ' fila=' || (SELECT string_agg(status::text, ',' ORDER BY status) FROM public.driver_approval_queue)
    || ' permissions=' || (SELECT allowed::text FROM public.permissions WHERE id = '00000000-0000-0000-0000-0000000000b1')
    || ' mensageria=' || (SELECT auto_notify_supplier::text FROM public.messaging_settings WHERE id = '00000000-0000-0000-0000-0000000000c1');
\if :{?RUN_TX}
  \ir papel_e_segundo_fator.tx_fim.sql
\else
  ROLLBACK;
\endif
