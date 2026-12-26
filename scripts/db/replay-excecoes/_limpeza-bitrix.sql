-- Desfaz o que os ajustes criaram e a producao nao tem. Roda logo depois da ultima
-- migration que le as colunas do Bitrix (ANCORA_BITRIX em replay.sh), para que as
-- posteriores, inclusive as novas, nao as enxerguem.
DROP FUNCTION IF EXISTS public.enfileirar_atividade_bitrix24();
ALTER TABLE public.alert_configurations
  DROP COLUMN IF EXISTS notify_bitrix24_task,
  DROP COLUMN IF EXISTS bitrix24_user_ids;
