-- erro: limpar_desafios_de_passkey_vencidos() nao existe
-- motivo: agenda o cron de uma funcao que so 20270109110000 cria (la com
-- CREATE OR REPLACE, que substitui este marcador). 20261217190002 depende do mesmo.
CREATE FUNCTION public.limpar_desafios_de_passkey_vencidos() RETURNS integer LANGUAGE sql AS 'SELECT 0';
