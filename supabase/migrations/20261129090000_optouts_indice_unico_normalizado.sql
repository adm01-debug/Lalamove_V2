-- Etapa 197 (B-015): notification_optouts tem PK no telefone cru, mas a regra
-- de negocio e o telefone normalizado (is_phone_opted_out compara
-- normalize_br_phone(phone)). Sem unicidade na expressao, o mesmo numero entra
-- em formatos diferentes e uma linha esquecida continua bloqueiando o cliente
-- mesmo depois de o administrador apagar a outra.
--
-- Conferido em producao antes de criar: select normalize_br_phone(phone),
-- count(*) from notification_optouts group by 1 having count(*) > 1 nao
-- devolve linhas (tabela vazia), entao nao ha duplicata a consolidar.
--
-- ATENCAO para o futuro: o indice depende de normalize_br_phone ser IMMUTABLE.
-- Se a funcao for reescrita (CREATE OR REPLACE) com regra diferente, rode
-- REINDEX INDEX public.uq_notification_optouts_norm depois da mudanca.
CREATE UNIQUE INDEX IF NOT EXISTS uq_notification_optouts_norm
  ON public.notification_optouts (public.normalize_br_phone(phone));

COMMENT ON INDEX public.uq_notification_optouts_norm IS
  'Etapa 197: impede o mesmo numero descadastrado duas vezes em formatos diferentes. Se normalize_br_phone mudar, rodar REINDEX.';