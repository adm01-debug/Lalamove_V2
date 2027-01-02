-- E407: corrida ate o teto e na Grande SP sai direto; acima do teto ou fora da
-- Grande SP fica pendente ate a Coordenacao de Logistica (manager, 2o fator) aprovar.
-- Roda no banco proprio do setup, com a migration aplicada. Cada caso imprime PASS/FALHA.
\if :{?RUN_TX}
BEGIN;
\set E407_TX on
\endif
\set QUIET on
\set ON_ERROR_STOP off
\pset format unaligned
\pset tuples_only on

CREATE TEMP TABLE e407 (ordem serial, caso text, espera text, obtido text, resultado text);
GRANT ALL ON e407 TO PUBLIC;
GRANT ALL ON SEQUENCE e407_ordem_seq TO PUBLIC;

CREATE FUNCTION pg_temp.avalia(p_caso text, p_valor numeric, p_idem text, p_stops jsonb, p_meta jsonb, p_espera text) RETURNS void
LANGUAGE plpgsql AS $f$
DECLARE
  v_res text;
  v_obtido text := '';
BEGIN
  BEGIN
    SET LOCAL ROLE service_role;
    PERFORM set_config('request.jwt.claims', '', true);
    SELECT coalesce(string_agg(r.status || '/' || coalesce(r.motivo, '-') || '/teto=' || r.teto::text, ','), 'sem-linha')
      INTO v_obtido
      FROM public.corrida_avaliar_teto(p_valor, p_idem, 'q-' || p_caso, p_stops, p_meta) r;
    v_res := CASE WHEN v_obtido = p_espera THEN 'PASS' ELSE 'FALHA' END;
  EXCEPTION WHEN OTHERS THEN
    v_obtido := 'erro ' || SQLSTATE || ': ' || SQLERRM;
    v_res := CASE WHEN p_espera = 'ERRO' THEN 'PASS' ELSE 'FALHA' END;
  END;
  RESET ROLE;
  INSERT INTO e407 (caso, espera, obtido, resultado) VALUES (p_caso, p_espera, v_obtido, v_res);
END;
$f$;

CREATE FUNCTION pg_temp.conta(p_caso text, p_espera text, p_sql text) RETURNS void
LANGUAGE plpgsql AS $f$
DECLARE
  v_obtido text;
  v_res text;
BEGIN
  BEGIN
    EXECUTE p_sql INTO v_obtido;
    v_res := CASE WHEN coalesce(v_obtido, 'vazio') = p_espera THEN 'PASS' ELSE 'FALHA' END;
  EXCEPTION WHEN OTHERS THEN
    v_obtido := 'erro ' || SQLSTATE || ': ' || SQLERRM;
    v_res := CASE WHEN p_espera = 'ERRO' THEN 'PASS' ELSE 'FALHA' END;
  END;
  -- Sem o RESET, o SET LOCAL ROLE do caso anterior vaza para os seguintes e tudo falha.
  RESET ROLE;
  INSERT INTO e407 (caso, espera, obtido, resultado) VALUES (p_caso, p_espera, coalesce(v_obtido, 'vazio'), v_res);
END;
$f$;

-- Coordenadas: dentro = Av. Paulista (Sao Paulo); fora = Rua XV de Novembro (Curitiba, PR).
\echo '-- casos 1 a 5: valor e regiao com o teto inicial de R$ 150,00'
SELECT pg_temp.avalia('01_dentro_do_teto_na_grandesp', 150.00, 'id-01',
  '[{"coordinates":{"lat":"-23.5613","lng":"-46.6558"}},{"coordinates":{"lat":"-23.5505","lng":"-46.6333"}}]'::jsonb, '{}'::jsonb, 'direto/-/teto=150.00');
SELECT pg_temp.avalia('02_acima_do_teto_na_grandesp', 150.01, 'id-02',
  '[{"coordinates":{"lat":"-23.5613","lng":"-46.6558"}},{"coordinates":{"lat":"-23.5505","lng":"-46.6333"}}]'::jsonb, '{}'::jsonb, 'pendente/valor/teto=150.00');
SELECT pg_temp.avalia('03_dentro_do_teto_fora_da_grandesp', 80.00, 'id-03',
  '[{"coordinates":{"lat":"-25.4284","lng":"-49.2733"}},{"coordinates":{"lat":"-25.4400","lng":"-49.2800"}}]'::jsonb, '{}'::jsonb, 'pendente/regiao/teto=150.00');
SELECT pg_temp.avalia('04_acima_do_teto_fora_da_grandesp', 180.00, 'id-04',
  '[{"coordinates":{"lat":"-25.4284","lng":"-49.2733"}},{"coordinates":{"lat":"-25.4400","lng":"-49.2800"}}]'::jsonb, '{}'::jsonb, 'pendente/valor_e_regiao/teto=150.00');
SELECT pg_temp.avalia('05_sem_coordenada_na_cotacao_fora', 80.00, 'id-05',
  '[]'::jsonb, '{}'::jsonb, 'pendente/regiao/teto=150.00');
SELECT pg_temp.avalia('05b_uma_parada_dentro_outra_fora', 80.00, 'id-05b',
  '[{"coordinates":{"lat":"-23.5613","lng":"-46.6558"}},{"coordinates":{"lat":"-25.4284","lng":"-49.2733"}}]'::jsonb, '{}'::jsonb, 'pendente/regiao/teto=150.00');
SELECT pg_temp.avalia('05d_metadata_do_navegador_nao_libera', 80.00, 'id-05d',
'[{"stopId":"s1"},{"stopId":"s2"}]'::jsonb, '{"pickup":{"lat":-23.5613,"lng":-46.6558},"delivery":{"lat":-23.5505,"lng":-46.6333}}'::jsonb, 'pendente/regiao/teto=150.00');
SELECT pg_temp.avalia('05e_so_metadata_fora_da_grandesp', 80.00, 'id-05e',
'[{"stopId":"s1"},{"stopId":"s2"}]'::jsonb, '{"pickup":{"lat":-25.4284,"lng":-49.2733},"delivery":{"lat":-25.4400,"lng":-49.2800}}'::jsonb, 'pendente/regiao/teto=150.00');
SELECT pg_temp.avalia('05c_sem_cotacao_valor_zero_recusa', 0, 'id-05c',
  '[{"coordinates":{"lat":"-23.5613","lng":"-46.6558"}}]'::jsonb, '{}'::jsonb, 'direto/-/teto=150.00');

\echo '-- caso 6: sem chamar a Lalamove (pendente nao criou pedido)'
SELECT pg_temp.conta('06_pendencia_nao_vira_pedido', '0',
  $$SELECT count(*)::text FROM public.lalamove_orders$$);

\echo '-- caso 8: idempotencia - repetir o mesmo pedido e mesmo valor nao duplica pendencia'
SELECT pg_temp.avalia('08a_repete_mesma_chave', 150.01, 'id-02',
  '[{"coordinates":{"lat":"-23.5613","lng":"-46.6558"}}]'::jsonb, '{}'::jsonb, 'pendente/valor/teto=150.00');
SELECT pg_temp.conta('08b_uma_pendencia_por_chave_valor', '1',
  $$SELECT count(*)::text FROM public.corrida_aprovacoes WHERE idempotencia_key = 'id-02' AND valor_cotado = 150.01$$);

\echo '-- caso 9: aprovacao exige papel de gerencia e segundo fator'
SELECT pg_temp.conta('09a_operador_sem_2fa_recusado', 'ERRO', $$SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000aa03","aal":"aal2","role":"authenticated"}', true); SET LOCAL ROLE authenticated; SELECT (public.corrida_aprovar((SELECT id FROM public.corrida_aprovacoes WHERE idempotencia_key = 'id-02'), NULL)).status$$);
SELECT pg_temp.conta('09b_viewer_recusado', 'ERRO', $$SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000aa04","aal":"aal2","role":"authenticated"}', true); SET LOCAL ROLE authenticated; SELECT (public.corrida_aprovar((SELECT id FROM public.corrida_aprovacoes WHERE idempotencia_key = 'id-02'), NULL)).status$$);
SELECT pg_temp.conta('09c_manager_sem_2fa_recusado', 'ERRO', $$SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000aa02","aal":"aal1","role":"authenticated"}', true); SET LOCAL ROLE authenticated; SELECT (public.corrida_aprovar((SELECT id FROM public.corrida_aprovacoes WHERE idempotencia_key = 'id-02'), NULL)).status$$);
SELECT pg_temp.conta('09e_admin_com_2fa_aprova', 'aprovada', $$SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000aa01","aal":"aal2","role":"authenticated"}', true); SELECT (public.corrida_aprovar((SELECT id FROM public.corrida_aprovacoes WHERE idempotencia_key = 'id-04'), NULL)).status$$);
SELECT pg_temp.conta('09d_manager_com_2fa_aprova', 'aprovada', $$SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000aa02","aal":"aal2","role":"authenticated"}', true); SET LOCAL ROLE authenticated; SELECT (public.corrida_aprovar((SELECT id FROM public.corrida_aprovacoes WHERE idempotencia_key = 'id-02'), NULL)).status FROM public.corrida_aprovacoes WHERE idempotencia_key = 'id-02' LIMIT 1$$);

-- caso 10: aprovada - a avaliacao seguinte devolve aprovada, e consumida so nasce uma vez
SELECT pg_temp.avalia('10a_aprovada_devolve_aprovada', 150.01, 'id-02',
  '[{"coordinates":{"lat":"-23.5613","lng":"-46.6558"}}]'::jsonb, '{}'::jsonb, 'aprovada/valor/teto=150.00');
SELECT pg_temp.conta('10b_aprovacao_consumida_uma_vez', 'ok', $$SELECT resultado FROM public.corrida_consumir_aprovacao_para_criar((SELECT id FROM public.corrida_aprovacoes WHERE idempotencia_key = 'id-02'), 150.01)$$);
SELECT pg_temp.conta('10c_segunda_chamada_consumida_recusa', 'consumida', $$SELECT resultado FROM public.corrida_consumir_aprovacao_para_criar((SELECT id FROM public.corrida_aprovacoes WHERE idempotencia_key = 'id-02'), 150.01)$$);
SELECT pg_temp.conta('10d_valor_errado_nao_consome', 'nao_aprovada', $$SELECT resultado FROM public.corrida_consumir_aprovacao_para_criar((SELECT id FROM public.corrida_aprovacoes WHERE idempotencia_key = 'id-03'), 80.00)$$);
SELECT pg_temp.conta('10e_recusar_exige_2fa', 'ERRO', $$SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000aa02","aal":"aal1","role":"authenticated"}', true); SET LOCAL ROLE authenticated; SELECT (public.corrida_recusar((SELECT id FROM public.corrida_aprovacoes WHERE idempotencia_key = 'id-03'), 'sem verba', NULL)).status$$);
SELECT pg_temp.conta('10f_recusar_com_2fa_grava_motivo', 'recusada/sem verba', $$SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000aa02","aal":"aal2","role":"authenticated"}', true); SET LOCAL ROLE authenticated; SELECT status || '/' || coalesce(motivo_recusa, '-') FROM public.corrida_recusar((SELECT id FROM public.corrida_aprovacoes WHERE idempotencia_key = 'id-03'), 'sem verba', NULL)$$);
SELECT pg_temp.avalia('10g_recusada_devolve_recusada', 80.00, 'id-03',
  '[{"coordinates":{"lat":"-25.4284","lng":"-49.2733"}}]'::jsonb, '{}'::jsonb, 'recusada/regiao/teto=150.00');

\echo '-- caso 10h-10l: identidade de quem decide, devolucao e corrida nova apos consumo'
SELECT pg_temp.conta('10h_operador_nao_se_passa_por_gerente', 'ERRO', $$SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000aa03","aal":"aal2","role":"authenticated"}', true); SET LOCAL ROLE authenticated; SELECT status FROM public.corrida_aprovar((SELECT '00000000-0000-0000-0000-000000000000'::uuid), '00000000-0000-0000-0000-00000000aa02')$$);
SELECT pg_temp.conta('10i_operador_nao_aprova_pendencia_alheia', 'pendente', $$DO $d$ BEGIN PERFORM set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000aa03","aal":"aal2","role":"authenticated"}', true); PERFORM public.corrida_aprovar((SELECT id FROM public.corrida_aprovacoes WHERE idempotencia_key = 'id-05b'), '00000000-0000-0000-0000-00000000aa02'); EXCEPTION WHEN insufficient_privilege THEN NULL; END $d$; SELECT status FROM public.corrida_aprovacoes WHERE idempotencia_key = 'id-05b'$$);
SELECT pg_temp.avalia('10j_consumida_pede_nova_aprovacao', 150.01, 'id-02',
  '[{"coordinates":{"lat":"-23.5613","lng":"-46.6558"}}]'::jsonb, '{}'::jsonb, 'pendente/valor/teto=150.00');
SELECT pg_temp.conta('10k_devolve_consumida_sem_pedido', 'true', $$SELECT public.corrida_devolver_aprovacao((SELECT id FROM public.corrida_aprovacoes WHERE idempotencia_key = 'id-02' AND status = 'consumida'))::text$$);
SELECT pg_temp.conta('10l_devolvida_volta_aprovada', '1', $$SELECT count(*)::text FROM public.corrida_aprovacoes WHERE idempotencia_key = 'id-02' AND status = 'aprovada'$$);

\echo '-- casos 11 e 12: teto editavel - valor invalido recusa, quem muda fica no historico'
SELECT pg_temp.conta('11a_teto_negativo_recusado', 'ERRO', $$SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000aa02","aal":"aal2","role":"authenticated"}', true); SET LOCAL ROLE authenticated; SELECT public.corrida_definir_teto(-1, 'teste')::text$$);
SELECT pg_temp.conta('11b_teto_texto_recusado', 'ERRO', $$SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000aa02","aal":"aal2","role":"authenticated"}', true); SET LOCAL ROLE authenticated; SELECT public.corrida_definir_teto('abc'::numeric, 'teste')::text$$);
SELECT pg_temp.conta('11c_teto_zero_recusado', 'ERRO', $$SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000aa02","aal":"aal2","role":"authenticated"}', true); SET LOCAL ROLE authenticated; SELECT public.corrida_definir_teto(0, 'teste')::text$$);
SELECT pg_temp.conta('11d_operador_nao_muda_teto', 'ERRO', $$SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000aa03","aal":"aal2","role":"authenticated"}', true); SET LOCAL ROLE authenticated; SELECT public.corrida_definir_teto(200, 'teste')::text$$);
SELECT pg_temp.conta('11e_manager_sem_2fa_nao_muda_teto', 'ERRO', $$SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000aa02","aal":"aal1","role":"authenticated"}', true); SET LOCAL ROLE authenticated; SELECT public.corrida_definir_teto(200, 'teste')::text$$);
SELECT pg_temp.conta('12a_manager_2fa_muda_para_200', '200.00', $$SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000aa02","aal":"aal2","role":"authenticated"}', true); SET LOCAL ROLE authenticated; SELECT public.corrida_definir_teto(200, 'reajuste acordado')::text$$);
SELECT pg_temp.conta('12b_historico_guarda_quem_e_quanto', '150.00/200.00/00000000-0000-0000-0000-00000000aa02/reajuste acordado', $$SELECT valor_anterior || '/' || valor_novo || '/' || alterado_por || '/' || motivo FROM public.corrida_parametros_historico WHERE chave = 'teto_corrida_sem_aprovacao' ORDER BY alterado_em DESC LIMIT 1$$);
SELECT pg_temp.avalia('12c_200_direto', 200.00, 'id-12c',
  '[{"coordinates":{"lat":"-23.5613","lng":"-46.6558"}}]'::jsonb, '{}'::jsonb, 'direto/-/teto=200.00');
SELECT pg_temp.avalia('12d_200_01_pendente', 200.01, 'id-12d',
  '[{"coordinates":{"lat":"-23.5613","lng":"-46.6558"}}]'::jsonb, '{}'::jsonb, 'pendente/valor/teto=200.00');

\echo '-- escrita direta na tabela: visitante e logado nao conseguem gravar (so as RPCs)'
SELECT pg_temp.conta('13a_anonimo_nao_le_aprovacoes', 'ERRO', $$SELECT set_config('request.jwt.claims', '', true); SET LOCAL ROLE anon; SELECT count(*)::text FROM public.corrida_aprovacoes$$);
SELECT pg_temp.conta('13b_operador_nao_le_aprovacoes', '0', $$SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000aa03","aal":"aal2","role":"authenticated"}', true); SET LOCAL ROLE authenticated; SELECT count(*)::text FROM public.corrida_aprovacoes$$);
SELECT pg_temp.conta('13c_manager_nao_grava_tabela', 'ERRO', $$SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000aa02","aal":"aal2","role":"authenticated"}', true); SET LOCAL ROLE authenticated; UPDATE public.corrida_aprovacoes SET status = 'aprovada' WHERE idempotencia_key = 'id-04'$$);
SELECT pg_temp.conta('13d_authenticated_nao_executa_avalia', 'ERRO', $$SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000aa02","aal":"aal2","role":"authenticated"}', true); SET LOCAL ROLE authenticated; SELECT public.corrida_avaliar_teto(10, 'x', 'q', '[]'::jsonb)::text FROM public.corrida_avaliar_teto(10, 'x', 'q', '[]'::jsonb)$$);

\echo '-- RESULTADO'
SELECT lpad((row_number() OVER w)::text, 2, '0') || ' ' || rpad(caso, 42) || ' ' || rpad(espera, 22) || ' ' || rpad(resultado, 6) || ' ' || obtido
FROM e407 WINDOW w AS (ORDER BY ordem)
ORDER BY ordem;

\echo '-- placar (falhas esperado 0)'
SELECT 'total ' || count(*) || ' | pass ' || count(*) FILTER (WHERE resultado = 'PASS') || ' | falha ' || count(*) FILTER (WHERE resultado = 'FALHA') FROM e407;

\if :{?E407_TX}
ROLLBACK;
\endif
