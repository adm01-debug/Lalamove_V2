-- exige: 20261230123000_corrida_pedida_pelo_loggi.sql 20270109090000_mfa_exigido_nas_tabelas_de_seguranca.sql
-- motivo: o replay aplica em ordem de carimbo, mas as duas foram para producao depois desta.
-- A 20270109090000 refaz, com o segundo fator, o UPDATE das paradas que esta migration cria.
-- A corrida do Loggi precisa de mascarar_telefones(text), que nasce nesta migration.
-- Carimbo nao se mexe: as duas ja rodaram em producao. O replay aplica as duas na ordem acima,
-- cada uma com o proprio ajuste, e depois esta; na vez delas, so pula.
-- A 20261230123000 sobe primeiro porque nenhuma outra migration desta janela depende dela alem
-- desta; a 20270109090000 sobe em seguida e a corrida nao toca em nada que ela mude.

-- O ensaio precisa da funcao antes do corpo desta migration: sem ela a corrida do Loggi para.
-- Mesmo corpo da 20270110009000 (linha 8 em diante); a versao definitiva continua vindo depois,
-- pela 20270110012000/017000, como no banco de verdade.
CREATE OR REPLACE FUNCTION public.mascarar_telefones(p_texto text)
RETURNS text LANGUAGE sql IMMUTABLE PARALLEL SAFE SET search_path = '' AS $$
  SELECT regexp_replace(
           p_texto,
           '(?<!\d)(\+?55[\s.-]?)?\(?\d{2}\)?[\s.-]?9?[\s.-]?\d{4}[\s.-]?\d{4}(?!\d)',
           '***RESTRITO***', 'g');
$$;
