-- Prova da 20261231000700: o desfazer recusa tirar coluna com dado.
-- Roda em banco descartavel:  pg-descartavel psql <nome> -q -f - < este arquivo
--
-- Sempre da erro de proposito no bloco que deve ser barrado; o `BEGIN ... EXCEPTION` dentro do bloco DO
-- segura o erro e a prova segue.

\set ON_ERROR_STOP on

CREATE SCHEMA IF NOT EXISTS prova_desfazer;

DROP TABLE IF EXISTS prova_desfazer.ensaio;
CREATE TABLE prova_desfazer.ensaio (
  id bigserial PRIMARY KEY,
  com_dado text,
  vazia text,
  so_nulos text
);

INSERT INTO prova_desfazer.ensaio (com_dado, vazia, so_nulos)
SELECT 'cliente-' || g, NULL, NULL FROM generate_series(1, 5) g;

DO $$
BEGIN
  -- 1. coluna com dado: tem que RECUSAR e dizer quantas linhas.
  BEGIN
    PERFORM public.remover_coluna_se_vazia('prova_desfazer.ensaio', 'com_dado');
    RAISE EXCEPTION 'FALHOU: a coluna com dado foi removida';
  EXCEPTION WHEN dependent_objects_still_exist THEN
    IF SQLERRM NOT LIKE '%tem 5 linha(s)%' THEN
      RAISE EXCEPTION 'FALHOU: a recusa nao citou a contagem. Mensagem: %', SQLERRM;
    END IF;
    RAISE NOTICE 'ok 1: recusou com dado (5 linhas)';
  END;

  IF NOT EXISTS (
    SELECT 1 FROM pg_attribute
     WHERE attrelid = 'prova_desfazer.ensaio'::regclass AND attname = 'com_dado' AND NOT attisdropped
  ) THEN
    RAISE EXCEPTION 'FALHOU: a coluna com dado sumiu mesmo com a recusa';
  END IF;
  IF (SELECT count(*) FROM prova_desfazer.ensaio WHERE com_dado IS NOT NULL) <> 5 THEN
    RAISE EXCEPTION 'FALHOU: os 5 valores nao estao todos la';
  END IF;

  -- 2. coluna com NULL e coluna vazia: remove.
  PERFORM public.remover_coluna_se_vazia('prova_desfazer.ensaio', 'so_nulos');
  PERFORM public.remover_coluna_se_vazia('prova_desfazer.ensaio', 'vazia');
  IF EXISTS (
    SELECT 1 FROM pg_attribute
     WHERE attrelid = 'prova_desfazer.ensaio'::regclass AND attname IN ('so_nulos', 'vazia') AND NOT attisdropped
  ) THEN
    RAISE EXCEPTION 'FALHOU: coluna vazia nao foi removida';
  END IF;
  RAISE NOTICE 'ok 2: removeu as colunas sem dado';

  -- 3. nome errado: RECUSA, nao passa em silencio.
  BEGIN
    PERFORM public.remover_coluna_se_vazia('prova_desfazer.ensaio', 'nao_existe');
    RAISE EXCEPTION 'FALHOU: aceitou coluna inexistente';
  EXCEPTION WHEN undefined_column THEN
    RAISE NOTICE 'ok 3: recusou coluna inexistente';
  END;

  BEGIN
    PERFORM public.remover_coluna_se_vazia('nao_existe', 'x');
    RAISE EXCEPTION 'FALHOU: aceitou tabela inexistente';
  EXCEPTION WHEN undefined_table THEN
    RAISE NOTICE 'ok 4: recusou tabela inexistente';
  END;
END $$;

-- 5. quem pode chamar.
DO $$
DECLARE v_anon boolean; v_autent boolean; v_serv boolean;
BEGIN
  SELECT EXISTS (
    SELECT 1 FROM pg_proc p,
      LATERAL aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
     WHERE p.oid = 'public.remover_coluna_se_vazia(text, text, text)'::regprocedure
       AND a.grantee = (SELECT oid FROM pg_roles WHERE rolname = 'anon')
       AND a.privilege_type = 'EXECUTE') INTO v_anon;
  SELECT EXISTS (
    SELECT 1 FROM pg_proc p,
      LATERAL aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
     WHERE p.oid = 'public.remover_coluna_se_vazia(text, text, text)'::regprocedure
       AND a.grantee = (SELECT oid FROM pg_roles WHERE rolname = 'authenticated')
       AND a.privilege_type = 'EXECUTE') INTO v_autent;
  SELECT EXISTS (
    SELECT 1 FROM pg_proc p,
      LATERAL aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
     WHERE p.oid = 'public.remover_coluna_se_vazia(text, text, text)'::regprocedure
       AND a.grantee = (SELECT oid FROM pg_roles WHERE rolname = 'service_role')
       AND a.privilege_type = 'EXECUTE') INTO v_serv;

  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    RAISE NOTICE 'ok 5: banco de ensaio cru sem service_role; a concessao e conferida no deploy';
  ELSE
    IF v_anon OR v_autent THEN
      RAISE EXCEPTION 'FALHOU: anon(%) ou authenticated(%) pode executar', v_anon, v_autent;
    END IF;
    IF NOT v_serv THEN
      RAISE EXCEPTION 'FALHOU: service_role nao pode executar';
    END IF;
    RAISE NOTICE 'ok 5: so service_role executa';
  END IF;
END $$;

DROP SCHEMA prova_desfazer CASCADE;
SELECT 'PROVA OK' AS resultado;
