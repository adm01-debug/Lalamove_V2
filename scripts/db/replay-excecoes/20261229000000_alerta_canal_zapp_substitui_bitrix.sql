-- erro: column "notify_bitrix24_task" does not exist
-- motivo: 20261221150000 ja removeu as colunas do Bitrix, e esta migration (e as
-- de 20261231100000/200000) ainda as leem. Sem o ajuste, um banco novo nasce sem
-- notify_zapp_message/notify_zapp_group. As colunas saem em _fim.sql.
ALTER TABLE public.alert_configurations
  ADD COLUMN IF NOT EXISTS notify_bitrix24_task boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS bitrix24_user_ids integer[];
