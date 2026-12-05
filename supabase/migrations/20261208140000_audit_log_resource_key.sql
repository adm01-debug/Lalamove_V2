-- Etapa 233 (B-033): a auditoria da configuracao de mapas gravava um
-- `resource_id` aleatorio a cada linha. `audit_log.resource_id` e UUID NOT NULL e
-- `geo_settings`/`geo_budget`/`geo_defaults` sao chaveadas por texto/boolean, entao
-- o trigger nao tinha UUID para informar e chamava `gen_random_uuid()`. Resultado:
-- filtrar o historico de um item especifico era impossivel e o indice
-- `audit_log_resource_idx` nao servia para nada (todo id era inedito).
--
-- Aditivo: `resource_key` ao lado de `resource_id`, que continua obrigatorio e com
-- o tipo original (ha dado UUID real de outros modulos — trocar o tipo reescreveria
-- a tabela). Idempotente.

BEGIN;

ALTER TABLE public.audit_log ADD COLUMN IF NOT EXISTS resource_key text;

CREATE INDEX IF NOT EXISTS audit_log_resource_key_idx
  ON public.audit_log (resource_type, resource_key);

-- A funcao e compartilhada pelas tres tabelas de configuracao. Referenciar um
-- campo que nao existe na tabela do trigger derruba a transacao com 42703 — foi
-- assim que a configuracao de mapas ficou imutavel quando `audit_log` sumiu
-- (vide 20261121192500). Por isso a chave sai do proprio JSON ja montado:
-- geo_settings -> function | geo_budget -> provider | geo_defaults -> 'singleton'.
CREATE OR REPLACE FUNCTION public.geo_audit_config()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_changes jsonb := jsonb_build_object('before', to_jsonb(OLD), 'after', to_jsonb(NEW));
  v_chave   text  := CASE TG_TABLE_NAME
                       WHEN 'geo_settings' THEN 'function'
                       WHEN 'geo_budget'   THEN 'provider'
                     END;
BEGIN
  INSERT INTO audit_log (user_id, action, resource_type, resource_id, resource_key, changes)
  VALUES (
    auth.uid(),
    TG_OP,
    TG_TABLE_NAME,
    gen_random_uuid(),
    COALESCE(
      -- DELETE nao tem `after` (o jsonb traz `"after": null`), por isso os dois lados.
      (v_changes -> 'after')  ->> v_chave,
      (v_changes -> 'before') ->> v_chave,
      'singleton'
    ),
    v_changes
  );
  RETURN COALESCE(NEW, OLD);
END; $$;

COMMENT ON COLUMN public.audit_log.resource_key IS
  'Chave textual do recurso auditado quando ele nao tem id UUID (ex.: linha de geo_settings). Etapa 233.';

COMMIT;