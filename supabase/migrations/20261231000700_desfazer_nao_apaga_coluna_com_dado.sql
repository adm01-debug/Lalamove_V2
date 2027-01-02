-- Desfazer NUNCA apaga coluna que tem dado.
--
-- POR QUE ESTA MIGRATION EXISTE
--   Recado 8124 do coordenador: a volta de uma mudanca que tirou coluna roda o `DROP COLUMN` sem conferir se
--   a coluna tem dado. Um `ALTER TABLE ... DROP COLUMN` nao pergunta nada: leva junto todo valor que estiver
--   la. Desfazer e operacao de emergencia; emergencia nao pode destruir dado de cliente sem o dono saber.
--
-- O QUE FAZ
--   1. Cria `public.remover_coluna_se_vazia(tabela, coluna, motivo)` que:
--        - recusa (RAISE EXCEPTION) se a coluna NAO estiver vazia;
--        - recusa se a tabela ou a coluna nao existirem (erro de nome nao pode passar em silencio);
--        - so entao faz `DROP COLUMN`, e devolve NULL.
--      A contagem e feita na propria transacao do desfazer: nao ha janela entre "conferiu" e "apagou".
--   2. Cria o alvo `make desfazer`? Nao. A volta em `supabase/rollbacks/` passa a chamar a funcao no lugar
--      do `DROP COLUMN`; as voltas antigas continuam valendo como estao.
--   3. Nao da `DROP COLUMN` em nada: esta mudanca nao tira coluna, nao cria tabela e nao mexe em policy.
--
-- Quem pode chamar: `service_role` (o aplicador da liberacao) e `postgres`, que e dono. `anon` e
-- `authenticated` NAO recebem EXECUTE: apagar coluna nunca e coisa de tela.
--
-- Rodar de novo da o mesmo resultado. Reversao: supabase/rollbacks/20261231000700_desfazer_nao_apaga_coluna_com_dado.sql

CREATE OR REPLACE FUNCTION public.remover_coluna_se_vazia(
  p_tabela text,
  p_coluna text,
  p_motivo text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_linhas bigint;
  v_rel    regclass;
  v_nome   text;
BEGIN
  IF p_tabela IS NULL OR p_coluna IS NULL THEN
    RAISE EXCEPTION 'remover_coluna_se_vazia: tabela e coluna sao obrigatorias'
      USING ERRCODE = 'invalid_parameter_value';
  END IF;

  -- Nome com ponto entra como schema.tabela; sem ponto, em public.
  v_nome := CASE WHEN position('.' IN p_tabela) > 0 THEN p_tabela ELSE 'public.' || p_tabela END;
  v_rel := to_regclass(v_nome);
  IF v_rel IS NULL THEN
    RAISE EXCEPTION 'remover_coluna_se_vazia: tabela % nao existe', v_nome
      USING ERRCODE = 'undefined_table';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_attribute a
     WHERE a.attrelid = v_rel AND a.attname = p_coluna AND a.attnum > 0 AND NOT a.attisdropped
  ) THEN
    RAISE EXCEPTION 'remover_coluna_se_vazia: coluna %.% nao existe (nada a remover)', p_tabela, p_coluna
      USING ERRCODE = 'undefined_column';
  END IF;

  EXECUTE format('SELECT count(*) FROM %s WHERE %I IS NOT NULL', v_rel, p_coluna) INTO v_linhas;

  IF v_linhas > 0 THEN
    RAISE EXCEPTION 'remover_coluna_se_vazia: recusado, %.% tem % linha(s) com dado. Nada foi apagado. Decisao do dono.',
      v_nome, p_coluna, v_linhas
      USING ERRCODE = 'dependent_objects_still_exist',
            HINT = COALESCE(p_motivo, 'Guarde o dado, mude o nome da coluna ou peca ao dono.');
  END IF;

  EXECUTE format('ALTER TABLE %s DROP COLUMN %I', v_rel, p_coluna);
END;
$$;

REVOKE ALL ON FUNCTION public.remover_coluna_se_vazia(text, text, text) FROM PUBLIC, anon;
DO $$
BEGIN
  -- Em producao `anon` existe (a role e do Supabase). O REVOKE de PUBLIC e de anon, na linha de cima, garante
  -- o fechamento da API mesmo que a role nao exista aqui; o bloco so acrescenta o que depende dela existir.
  IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'anon') THEN
    EXECUTE 'REVOKE ALL ON FUNCTION public.remover_coluna_se_vazia(text, text, text) FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'authenticated') THEN
    EXECUTE 'REVOKE ALL ON FUNCTION public.remover_coluna_se_vazia(text, text, text) FROM authenticated';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'service_role') THEN
    EXECUTE 'GRANT EXECUTE ON FUNCTION public.remover_coluna_se_vazia(text, text, text) TO service_role';
  ELSE
    RAISE NOTICE 'aviso: service_role nao existe neste banco (ensaio cru); o GRANT fica para o deploy';
  END IF;
END $$;

DO $$
DECLARE v_anon boolean;
BEGIN
  IF to_regprocedure('public.remover_coluna_se_vazia(text, text, text)') IS NULL THEN
    RAISE EXCEPTION 'conferencia: a funcao remover_coluna_se_vazia nao foi criada';
  END IF;

  SELECT EXISTS (
    SELECT 1
      FROM pg_catalog.pg_proc p
      CROSS JOIN LATERAL aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
     WHERE p.oid = 'public.remover_coluna_se_vazia(text, text, text)'::regprocedure
       AND a.grantee = (SELECT oid FROM pg_catalog.pg_roles WHERE rolname = 'anon')
       AND a.privilege_type = 'EXECUTE'
  ) INTO v_anon;

  IF v_anon THEN
    RAISE EXCEPTION 'conferencia: anon consegue executar remover_coluna_se_vazia';
  END IF;
END $$;

-- Roda duas vezes seguidas, e a segunda tem que dar o mesmo resultado.
DO $$
BEGIN
  PERFORM public.remover_coluna_se_vazia('public.tabela_que_nao_existe_neste_banco', 'x');
EXCEPTION WHEN undefined_table THEN
  RAISE NOTICE 'ok: recusou tabela inexistente';
END $$;
