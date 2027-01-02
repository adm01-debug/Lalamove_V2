-- Desfazer da 20270102140000 (E407: teto de corrida e aprovacao por valor/regiao).
-- Fica fora de supabase/migrations para nunca ser aplicada em fila. Roda em transacao
-- propria como os demais desfazer do repo: se parar no meio, nada fica pela metade.
--
-- O que faz: tira as funcoes da regra do ar (a edge nao consegue mais aplicar o teto
-- e recusa criar a corrida com TETO_INDISPONIVEL em vez de cair em silencio num
-- caminho sem regra). AS TABELAS E OS DADOS FICAM: corrida_aprovacoes,
-- corrida_parametros, corrida_parametros_historico e corrida_grandesp continuam com
-- todo o historico de pedidos, decisoes e mudancas do teto. Reaplicar a migration
-- (que e idempotente) devolve tudo.
begin;

drop function if exists public.corrida_consumir_aprovacao_para_criar(uuid, numeric);
drop function if exists public.corrida_consumir_aprovacao(uuid, numeric);
drop function if exists public.corrida_recusar(uuid, text, uuid);
drop function if exists public.corrida_aprovar(uuid, uuid);
drop function if exists public.corrida_criar_pendencia(text, numeric, numeric, text, text);
drop function if exists public.corrida_ja_aprovada(numeric, text);
drop function if exists public.corrida_avaliar_teto(numeric, text, text, jsonb, jsonb, uuid);
drop function if exists public.corrida_devolver_aprovacao(uuid);
drop function if exists public.corrida_ponto_na_grandesp(jsonb);
drop function if exists public.corrida_texto_motivo(text);
drop function if exists public.corrida_definir_teto(numeric, text);
drop function if exists public.corrida_teto_vigente();
drop function if exists public.corrida_teto_inicial();
drop function if exists public.corrida_uid();

commit;
