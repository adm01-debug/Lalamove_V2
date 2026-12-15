-- Regra do dono (14/12/2026): mensagem aos colaboradores da Promo Brindes sai
-- pelo Zapp Web V2 — no contato individual e no grupo de trabalho. O despacho
-- (`send-notification`) e `alert_configurations` so tinham destino individual,
-- entao "avisar a equipe" nao tinha como ser configurado: a unica coluna de
-- equipe era `bitrix24_user_ids`, que cria tarefa no Bitrix, nao mensagem.
--
-- `notify_bitrix24_task` / `bitrix24_user_ids` NAO sao removidos: ficam
-- deprecados como canal de mensagem (o Bitrix segue dono do CRM). DROP de
-- coluna de configuracao apagaria escolha do operador sem necessidade.

ALTER TABLE public.alert_configurations
  ADD COLUMN IF NOT EXISTS notify_zapp_group boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS zapp_group_jids text[] NOT NULL DEFAULT '{}'::text[];

COMMENT ON COLUMN public.alert_configurations.notify_zapp_group IS
  'Liga o aviso aos grupos de trabalho do WhatsApp, enviado pelo Zapp Web V2.';
COMMENT ON COLUMN public.alert_configurations.zapp_group_jids IS
  'JIDs dos grupos de trabalho no formato <digitos>@g.us (id do grupo no WhatsApp).';
COMMENT ON COLUMN public.alert_configurations.notify_bitrix24_task IS
  'DEPRECADO como canal de mensagem (dono, 14/12/2026): mensagem a colaborador sai pelo Zapp Web V2. Mantido para nao perder configuracao historica.';

-- JID com digito faltando nunca pode virar envio mudo: a validacao fica no
-- banco, com o mesmo formato que a edge `integration-messages` do Zapp aceita.
CREATE OR REPLACE FUNCTION public.zapp_group_jids_valid(p_jids text[])
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT COALESCE(bool_and(jid ~ '^[0-9]{10,25}[@]g[.]us$'), true)
  FROM unnest(p_jids) AS jid;
$$;

ALTER TABLE public.alert_configurations
  DROP CONSTRAINT IF EXISTS alert_configurations_zapp_group_jids_formato;
ALTER TABLE public.alert_configurations
  ADD CONSTRAINT alert_configurations_zapp_group_jids_formato
  CHECK (public.zapp_group_jids_valid(zapp_group_jids));
