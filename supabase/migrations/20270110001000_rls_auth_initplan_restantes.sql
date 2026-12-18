-- ============================================================================
-- RLS: fecha o initplan nas policies que nasceram depois de 20261126200000.
--
-- A migration 20261126200000_rls_auth_initplan.sql envolveu 221 policies de
-- `public`. O snapshot do banco (docs/contexto/supabase/lints.md, job `banco`)
-- mostra que 18 nasceram depois dela e continuam chamando `auth.uid()` dentro do
-- predicado, que o planejador avalia por linha candidata.
--
-- Mesmo mecanismo, mesmas provas: nada de policy e criada, removida, renomeada
-- ou muda de `cmd`/`roles`; a troca e so de avaliacao (o subselect vira
-- InitPlan). A lista NAO e fixa -- a migration varre `pg_policies` e pega
-- qualquer policy de `public` ainda sem o subselect, entao uma policy criada
-- entre a migration anterior e esta tambem entra. Rodar de novo nao envolve
-- duas vezes. As duas provas no fim abortam a migration inteira se alguma
-- policy sumir ou se a logica mudar.
--
-- Reverter: o texto logico nao muda, entao nao ha o que reverter em
-- comportamento. Para voltar ao texto anterior, reaplique a policy com
-- `auth.uid()` cru -- nao ha motivo para isso.
-- ============================================================================
BEGIN;

CREATE FUNCTION pg_temp.unwrap_auth(e text) RETURNS text
LANGUAGE sql IMMUTABLE AS $fn$
  SELECT regexp_replace(coalesce(e, ''),
           '\(\s*select\s+auth\.(uid|role)\(\)(\s+AS\s+\w+)?\s*\)', 'auth.\1()', 'gi');
$fn$;

-- mesmo desfazimento acima, agora sem espacos, para comparar textos
CREATE FUNCTION pg_temp.norm_auth(e text) RETURNS text
LANGUAGE sql IMMUTABLE AS $fn$
  SELECT lower(regexp_replace(pg_temp.unwrap_auth(coalesce(e, '')), '\s', '', 'g'));
$fn$;

-- remove o subselect ja aplicado, deixando so as chamadas cruas
CREATE FUNCTION pg_temp.strip_auth_subselect(e text) RETURNS text
LANGUAGE sql IMMUTABLE AS $fn$
  SELECT regexp_replace(coalesce(e, ''),
           '\(\s*select\s+auth\.(uid|role)\(\)(\s+AS\s+\w+)?\s*\)', '', 'gi');
$fn$;

CREATE TEMP TABLE _pol_before ON COMMIT DROP AS
SELECT schemaname, tablename, policyname, cmd, roles::text[] AS roles, qual, with_check
  FROM pg_policies
 WHERE schemaname = 'public'
   AND (coalesce(qual, '') || ' ' || coalesce(with_check, '')) ~* 'auth\.(uid|role)\(\)';

DO $$
DECLARE
  r         record;
  v_qual    text;
  v_check   text;
  v_roles   text;
  v_using   text := '';
  v_checkkw text := '';
BEGIN
  FOR r IN SELECT * FROM _pol_before ORDER BY tablename, policyname LOOP
    v_qual := CASE WHEN r.qual IS NULL THEN NULL ELSE
      replace(replace(pg_temp.unwrap_auth(r.qual),
                      'auth.uid()', '(select auth.uid())'),
                      'auth.role()', '(select auth.role())') END;
    v_check := CASE WHEN r.with_check IS NULL THEN NULL ELSE
      replace(replace(pg_temp.unwrap_auth(r.with_check),
                      'auth.uid()', '(select auth.uid())'),
                      'auth.role()', '(select auth.role())') END;

    -- `USING` so existe onde o comando permite ler a linha; `WITH CHECK` so
    -- onde permite escrever. Emitir clausula fora disso e erro de sintaxe.
    v_using := CASE WHEN v_qual IS NOT NULL AND r.cmd IN ('ALL', 'SELECT', 'UPDATE', 'DELETE')
                    THEN format(' using (%s)', v_qual) ELSE '' END;
    v_checkkw := CASE WHEN v_check IS NOT NULL AND r.cmd IN ('ALL', 'INSERT', 'UPDATE')
                      THEN format(' with check (%s)', v_check) ELSE '' END;

    v_roles := array_to_string(array(SELECT quote_ident(x) FROM unnest(r.roles) AS x), ', ');

    EXECUTE format('alter policy %I on %I.%I to %s%s%s',
                   r.policyname, r.schemaname, r.tablename, v_roles, v_using, v_checkkw);
  END LOOP;
END $$;

-- Prova 1: nenhuma policy de `public` ficou com chamada de auth fora de subselect.
DO $$
DECLARE
  v_restantes text;
BEGIN
  SELECT string_agg(tablename || '.' || policyname, ', ') INTO v_restantes
    FROM pg_policies
   WHERE schemaname = 'public'
     AND ( pg_temp.strip_auth_subselect(qual)       ~* 'auth\.(uid|role)\(\)'
        OR pg_temp.strip_auth_subselect(with_check) ~* 'auth\.(uid|role)\(\)' );
  IF v_restantes IS NOT NULL THEN
    RAISE EXCEPTION 'policy sem initplan: %', v_restantes;
  END IF;
END $$;

-- Prova 2: desfazendo o subselect, o texto normalizado de cada expressao e o
-- mesmo de antes da troca.
DO $$
DECLARE
  r        record;
  v_qual   text;
  v_check  text;
BEGIN
  FOR r IN SELECT * FROM _pol_before LOOP
    SELECT coalesce(qual, ''), coalesce(with_check, '') INTO v_qual, v_check
      FROM pg_policies
     WHERE schemaname = r.schemaname AND tablename = r.tablename AND policyname = r.policyname;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'policy sumiu: %.%', r.tablename, r.policyname;
    END IF;
    IF pg_temp.norm_auth(r.qual) <> pg_temp.norm_auth(v_qual)
       OR pg_temp.norm_auth(r.with_check) <> pg_temp.norm_auth(v_check) THEN
      RAISE EXCEPTION 'expressao de %.% mudou: qual [%] -> [%], check [%] -> [%]',
        r.tablename, r.policyname,
        pg_temp.norm_auth(r.qual), pg_temp.norm_auth(v_qual),
        pg_temp.norm_auth(r.with_check), pg_temp.norm_auth(v_check);
    END IF;
  END LOOP;
END $$;

COMMIT;