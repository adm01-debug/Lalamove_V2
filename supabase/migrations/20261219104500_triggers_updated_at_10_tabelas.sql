-- Item 790 (auditoria orfaos-e-pendencias-2026-12-14): tabelas com updated_at
-- sem trigger de atualizacao, com o front gravando a hora pelo relogio do
-- navegador. Em producao (conferido em 19/12/2026) sao estas 10 tabelas sem
-- nenhum trigger de updated_at; geo_blocks ja tem update_geo_blocks_updated_at
-- e por isso nao entra aqui.
-- A funcao public.update_updated_at_column() (SET search_path = public, usada
-- por 19 tabelas) sobrescreve NEW.updated_at = now() em todo UPDATE, inclusive
-- o ramo UPDATE de um INSERT ... ON CONFLICT DO UPDATE.
BEGIN;

DROP TRIGGER IF EXISTS update_bitrix24_spa_sync_updated_at ON public.bitrix24_spa_sync;
CREATE TRIGGER update_bitrix24_spa_sync_updated_at BEFORE UPDATE ON public.bitrix24_spa_sync
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS update_geo_price_list_updated_at ON public.geo_price_list;
CREATE TRIGGER update_geo_price_list_updated_at BEFORE UPDATE ON public.geo_price_list
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS update_geo_usage_updated_at ON public.geo_usage;
CREATE TRIGGER update_geo_usage_updated_at BEFORE UPDATE ON public.geo_usage
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS update_lalamove_uapi_sessions_updated_at ON public.lalamove_uapi_sessions;
CREATE TRIGGER update_lalamove_uapi_sessions_updated_at BEFORE UPDATE ON public.lalamove_uapi_sessions
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS update_lalamove_uapi_snapshot_updated_at ON public.lalamove_uapi_snapshot;
CREATE TRIGGER update_lalamove_uapi_snapshot_updated_at BEFORE UPDATE ON public.lalamove_uapi_snapshot
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS update_lalamove_webhook_config_updated_at ON public.lalamove_webhook_config;
CREATE TRIGGER update_lalamove_webhook_config_updated_at BEFORE UPDATE ON public.lalamove_webhook_config
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS update_message_templates_updated_at ON public.message_templates;
CREATE TRIGGER update_message_templates_updated_at BEFORE UPDATE ON public.message_templates
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS update_messaging_settings_updated_at ON public.messaging_settings;
CREATE TRIGGER update_messaging_settings_updated_at BEFORE UPDATE ON public.messaging_settings
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS update_messaging_usage_updated_at ON public.messaging_usage;
CREATE TRIGGER update_messaging_usage_updated_at BEFORE UPDATE ON public.messaging_usage
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS update_notification_routes_updated_at ON public.notification_routes;
CREATE TRIGGER update_notification_routes_updated_at BEFORE UPDATE ON public.notification_routes
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

COMMIT;
