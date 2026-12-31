-- exige: 20270110009000_visoes_de_paradas_e_mensagens.sql
-- motivo: a corrida do Loggi (E284) subiu para producao DEPOIS desta visao, mas o carimbo dela e menor,
-- entao no replay do zero ela roda antes e a guarda da linha 30 para por falta de mascarar_telefones.
-- A funcao passa a nascer nesta excecao (mesmo corpo da 20270110009000); a visao aplica depois.
CREATE OR REPLACE FUNCTION public.mascarar_telefones(p_texto text)
RETURNS text LANGUAGE sql IMMUTABLE PARALLEL SAFE SET search_path = '' AS $$
  SELECT regexp_replace(
           p_texto,
           '(?<!\d)(\+?55[\s.-]?)?\(?\d{2}\)?[\s.-]?9?[\s.-]?\d{4}[\s.-]?\d{4}(?!\d)',
           '***RESTRITO***', 'g');
$$;
