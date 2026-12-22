-- updated_at em 13 tabelas que ficaram sem trigger.
--
-- Causa (medida em producao, 22/12/2026, pg_trigger x information_schema): havia
-- 16 objetos com coluna `updated_at` e nenhum trigger. Tres deles sao VIEW
-- (drivers_safe_view, orders_operator_view, orders_safe_view) e nao recebem
-- trigger; sobram 13 tabelas base em que `updated_at` nasce com DEFAULT now() e
-- nunca muda depois do INSERT -- qualquer relatorio "atualizado em" mente.
--
-- `bitrix24_spa_sync` estava na lista original e foi removida: a tabela nao
-- existe mais (Bitrix descomissionado em 20261221150000, dados em
-- `bitrix24_legado_arquivado`). O laço tambem confere a coluna antes de criar,
-- entao um ambiente que ainda a tenha ganha o trigger sem quebrar aqui.
--
-- Idempotente: CREATE OR REPLACE da funcao + DROP TRIGGER IF EXISTS antes de cada.
--
-- Reversao:
--   DROP TRIGGER IF EXISTS update_<tabela>_updated_at ON public.<tabela>;  (um por tabela)

CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$function$;

DO $$
DECLARE
  v_tabela text;
BEGIN
  FOREACH v_tabela IN ARRAY ARRAY[
    'bitrix24_spa_sync',
    'edge_secrets',
    'geo_price_list',
    'geo_usage',
    'lalamove_cotacao_ref',
    'lalamove_quotations',
    'lalamove_uapi_sessions',
    'lalamove_uapi_snapshot',
    'lalamove_webhook_config',
    'message_templates',
    'messaging_settings',
    'messaging_usage',
    'notification_messages',
    'notification_routes'
  ] LOOP
    IF EXISTS (
      SELECT 1 FROM information_schema.columns
       WHERE table_schema = 'public' AND table_name = v_tabela AND column_name = 'updated_at'
    ) THEN
      EXECUTE format('DROP TRIGGER IF EXISTS %I ON public.%I', 'update_' || v_tabela || '_updated_at', v_tabela);
      EXECUTE format(
        'CREATE TRIGGER %I BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column()',
        'update_' || v_tabela || '_updated_at', v_tabela);
    ELSE
      RAISE NOTICE 'pulando % (sem coluna updated_at)', v_tabela;
    END IF;
  END LOOP;
END $$;
