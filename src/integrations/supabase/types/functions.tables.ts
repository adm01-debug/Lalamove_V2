import type { Database, Json } from "../types";

export type functions_t = {
      arquivar_registro: {
        Args: { p_tabela: string; p_chave: string }
        Returns: boolean
      }
      admin_assign_user_role: {
        Args: {
          p_user_id: string | null
          p_role: Database["public"]["Enums"]["app_role"]
          p_notes?: string | null
          p_expires_at?: string | null
          p_email?: string | null
        }
        Returns: Database["public"]["Tables"]["user_roles"]["Row"]
      }
      admin_list_user_roles: {
        Args: Record<PropertyKey, never>
        Returns: {
          id: string
          user_id: string
          role: Database["public"]["Enums"]["app_role"]
          is_active: boolean
          notes: string | null
          expires_at: string | null
          assigned_by: string | null
          created_at: string
          email: string | null
        }[]
      }
      admin_revoke_user_role: {
        Args: {
          p_user_id: string
          p_role: Database["public"]["Enums"]["app_role"]
        }
        Returns: Database["public"]["Tables"]["user_roles"]["Row"]
      }
      acknowledge_alert: { Args: { p_alert_id: string }; Returns: boolean }
      alertas_email_sem_chave: {
        Args: Record<PropertyKey, never>
        Returns: {
          chave: string
          configurada: boolean
        }[]
      }
      add_job: {
        Args: {
          p_dedup_key?: string
          p_max_attempts?: number
          p_metadata?: Json
          p_payload: Json
          p_priority?: number
          p_run_at?: string | null
          p_type: string
        }
        Returns: string
      }
      cache_view_count: { Args: { p_view: string }; Returns: number }
      aprovar_motorista_da_fila: {
        Args: { p_approval_id: string; p_notes?: string | null }
        Returns: boolean
      }
      rejeitar_motorista_da_fila: {
        Args: { p_approval_id: string; p_notes?: string | null }
        Returns: boolean
      }
      classificar_motorista_da_fila: {
        Args: {
          p_approval_id: string
          p_queue_status: Database["public"]["Enums"]["approval_status"]
          p_driver_status: Database["public"]["Enums"]["driver_status"]
          p_risk_level: string
          p_risk_score: number
          p_notes?: string | null
          p_blacklist_reason?: string | null
          p_whitelisted?: boolean
        }
        Returns: boolean
      }
      can_run_db_diagnostics: { Args: { _user_id: string }; Returns: boolean }
      cancel_job: { Args: { p_job_id: string }; Returns: boolean }
      check_login_lockout: {
        Args: { p_email: string }
        Returns: {
          attempt_count: number
          is_locked: boolean
          remaining_seconds: number
        }[]
      }
      check_login_lockout_v2: {
        Args: { p_email: string; p_ip_address?: unknown }
        Returns: {
          attempt_count: number
          block_reason: string
          is_ip_blocked: boolean
          is_locked: boolean
          remaining_seconds: number
        }[]
      }
      claim_alert_notification: {
        Args: {
          p_alert_type: Database["public"]["Enums"]["alert_type"]
          p_dedup_key: string
          p_window_seconds: number
        }
        Returns: {
          occurrence_count: number
          should_send: boolean
          suppressed_count: number
        }[]
      }
      cleanup_expired_tokens: { Args: never; Returns: number }
      cleanup_old_audit_logs: {
        Args: {
          p_auth_retention_days?: number
          p_telemetry_retention_days?: number
        }
        Returns: Json
      }
      cleanup_old_cron_logs: { Args: never; Returns: number }
      cleanup_old_jobs: { Args: { p_days_old?: number }; Returns: number }
      cleanup_old_login_attempts: { Args: never; Returns: number }
      cleanup_old_observability_logs: {
        Args: {
          p_error_retention_days?: number
          p_rate_limit_retention_days?: number
        }
        Returns: Json
      }
      cleanup_old_region_cache: {
        Args: { p_retention_days?: number }
        Returns: number
      }
      cleanup_processing_logs: { Args: never; Returns: number }
      clear_login_attempts: { Args: { p_email: string }; Returns: undefined }
      create_audit_log: {
        Args: {
          p_action: string
          p_changes?: Json
          p_resource_id: string
          p_resource_type: string
        }
        Returns: undefined
      }
      delivery_metrics_manager: {
        Args: { p_days?: number }
        Returns: {
          avg_value: number | null
          cached_at: string | null
          cancelled_orders: number | null
          completed_orders: number | null
          delivery_date: string
          in_progress_orders: number | null
          total_orders: number | null
          total_value: number | null
        }[]
      }
      driver_stats_manager: {
        Args: { p_limit?: number; p_metrica?: string }
        Returns: {
          avg_rating: number | null
          cached_at: string | null
          cancelled_deliveries: number | null
          completed_deliveries: number | null
          driver_id: string
          driver_name: string | null
          last_delivery_at: string | null
          phone: string | null
          total_deliveries: number | null
        }[]
      }
      end_order_tracking: {
        Args: { p_order_id: string; p_reason?: string }
        Returns: number
      }
      ensure_tracking_events_partition: {
        Args: { p_month: string }
        Returns: string
      }
      hourly_metrics_manager: {
        Args: { p_hours?: number }
        Returns: {
          avg_value: number | null
          cached_at: string | null
          completed_orders: number | null
          hour: string
          total_orders: number | null
          total_value: number | null
        }[]
      }
      get_sla_metrics: {
        Args: { p_from: string; p_now?: string }
        Returns: {
          at_risk: number
          avg_delivery_minutes: number | null
          fastest_delivery: number | null
          hourly_stats: Json
          late: number
          measured: number
          on_time: number
          slowest_delivery: number | null
          status_breakdown: Json
          total_active: number
          total_orders: number
        }[]
      }
      geo_budget_status: {
        Args: never
        Returns: {
          blocked: boolean
          limit_usd: number
          pct: number
          provider: string
          spent_usd: number
          warn: boolean
        }[]
      }
      geo_emit_event: {
        Args: {
          p_distance_m: number
          p_driver_id: string
          p_enqueue: boolean
          p_eta_min: number
          p_event: Database["public"]["Enums"]["alert_type"]
          p_lat: number
          p_lng: number
          p_message: string
          p_metadata: Json
          p_order_id: string
          p_stop_index: number
          p_title: string
        }
        Returns: string
      }
      geo_haversine_m: {
        Args: { lat1: number; lat2: number; lng1: number; lng2: number }
        Returns: number
      }
      geo_point_to_polyline_m: {
        Args: { plat: number; plng: number; polyline: Json }
        Returns: number
      }
      geo_point_to_segment_m: {
        Args: {
          alat: number
          alng: number
          blat: number
          blng: number
          plat: number
          plng: number
        }
        Returns: number
      }
      geo_usage_increment: {
        Args: {
          p_count?: number
          p_function: string
          p_provider: string
          p_sku: string
        }
        Returns: undefined
      }
      get_active_uapi_token: {
        Args: never
        Returns: {
          access_token: string
          needs_refresh: boolean
          refresh_token: string
          token_age_hours: number
          user_fid: string
        }[]
      }
      get_contract_v1_sunset_readiness: {
        Args: { p_days?: number; p_threshold?: number }
        Returns: {
          contracts_using_v1: string[]
          last_v1_seen: string
          safe_to_remove: boolean
          threshold: number
          total_requests: number
          total_v1: number
          v1_ratio: number
          window_days: number
        }[]
      }
      get_cron_jobs_health: {
        Args: { p_runs_window?: number }
        Returns: {
          active: boolean
          failed_runs: number
          failure_rate: number
          jobid: number
          jobname: string
          last_run_duration_ms: number
          last_run_started: string
          last_status: string
          runs_considered: number
          schedule: string
        }[]
      }
      get_http_cron_health: {
        Args: { p_window?: string }
        Returns: {
          status_code: number
          timed_out: boolean
          total: number
          first_seen: string
          last_seen: string
          last_error_sample: string
        }[]
      }
      get_next_jobs: {
        Args: { p_limit?: number; p_types?: string[] }
        Returns: {
          attempts: number
          completed_at: string | null
          created_at: string
          created_by: string | null
          dedup_key: string | null
          error_message: string | null
          error_stack: string | null
          id: string
          max_attempts: number
          metadata: Json
          next_retry_at: string | null
          payload: Json
          priority: number
          started_at: string | null
          status: string
          type: string
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "job_queue"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      get_pending_escalations: {
        Args: never
        Returns: {
          alert_id: string
          alert_type: Database["public"]["Enums"]["alert_type"]
          created_at: string
          driver_id: string
          escalation_after_seconds: number
          message: string
          order_id: string
          severity: Database["public"]["Enums"]["alert_severity"]
          title: string
        }[]
      }
      get_user_permissions: {
        Args: { _user_id: string }
        Returns: {
          action: string
          module: string
          permission_name: string
        }[]
      }
      get_user_roles: {
        Args: { _user_id: string }
        Returns: Database["public"]["Enums"]["app_role"][]
      }
      has_permission: {
        Args: { _permission_name: string; _user_id: string }
        Returns: boolean
      }
      listar_operadores_mensagem: {
        Args: { p_ids: string[] }
        Returns: {
          id: string
          nome: string | null
          email: string | null
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      increment_contract_usage: {
        Args: {
          p_contract_name: string
          p_contract_version: string
          p_deprecated: boolean
        }
        Returns: undefined
      }
      is_aal2: { Args: never; Returns: boolean }
      is_country_blocked: { Args: { _country_code: string }; Returns: boolean }
      is_ip_blocked: { Args: { p_ip_address: unknown }; Returns: boolean }
      is_ip_whitelisted: { Args: { _ip_address: unknown }; Returns: boolean }
      is_known_device: {
        Args: { _fingerprint: string; _user_id: string }
        Returns: boolean
      }
      is_phone_opted_out: { Args: { p_phone: string }; Returns: boolean }
      is_token_valid: {
        Args: { p_token_hash: string }
        Returns: {
          expires_in_seconds: number
          is_valid: boolean
          user_id: string
        }[]
      }
      mark_job_completed: {
        Args: { p_job_id: string; p_result?: Json }
        Returns: boolean
      }
      mark_job_failed: {
        Args: {
          p_error_message: string
          p_error_stack?: string
          p_job_id: string
        }
        Returns: boolean
      }
      mark_job_processing: { Args: { p_job_id: string }; Returns: boolean }
      mcp_exec: { Args: { max_rows?: number; sql: string }; Returns: Json }
      mcp_exec_many: {
        Args: { max_rows?: number; statements: string[] }
        Returns: Json
      }
      mcp_introspect: {
        Args: { p_operation: string; p_params?: Json }
        Returns: Json
      }
      messaging_month_cost_cents: {
        Args: { p_month?: string }
        Returns: number
      }
      normalize_br_phone: { Args: { p_phone: string }; Returns: string }
      notification_messages_scrub_bodies: {
        Args: { p_keep_days?: number }
        Returns: number
      }
      notification_status_transition_allowed: {
        Args: { p_from: string; p_to: string }
        Returns: boolean
      }
      process_job_queue: {
        Args: { p_limit?: number }
        Returns: {
          processed: number
          requeued: number
        }[]
      }
      provision_tracking_partitions: { Args: never; Returns: Json }
      prune_tracking_events_partitions: {
        Args: { p_retention_months?: number }
        Returns: Json
      }
      record_failed_login: {
        Args: { p_email: string; p_ip_address?: unknown }
        Returns: {
          is_now_locked: boolean
          lockout_seconds: number
          total_attempts: number
        }[]
      }
      record_failed_login_v2: {
        Args: { p_email: string; p_ip_address?: unknown; p_user_agent?: string }
        Returns: {
          attempt_count: number
          is_locked: boolean
          is_suspicious: boolean
          lockout_seconds: number
        }[]
      }
      record_messaging_usage: {
        Args: {
          p_channel: string
          p_cost_cents?: number
          p_day?: string
          p_messages?: number
          p_provider: string
          p_segments?: number
        }
        Returns: {
          channel: string
          cost_cents: number
          day: string
          messages: number
          provider: string
          segments: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "messaging_usage"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      refresh_cache_view: {
        Args: { p_triggered_by?: string; p_view_name?: string }
        Returns: {
          duration_ms: number
          row_count: number
          status: string
          view_refreshed: string
        }[]
      }
      refresh_geo_jobs: {
        Args: never
        Returns: {
          enqueued_eta: number
          enqueued_route: number
        }[]
      }
      retry_job: { Args: { p_job_id: string }; Returns: Json }
      enfileirar_job: {
        Args: {
          p_type: string
          p_payload: Json
          p_priority?: number
          p_max_attempts?: number
          p_run_at?: string | null
          p_metadata?: Json
        }
        Returns: Json
      }
      rollup_contract_version_usage: {
        Args: { p_retention_days?: number }
        Returns: Json
      }
      run_daily_cleanup: { Args: never; Returns: Json }
      run_daily_cleanup_with_logging: { Args: never; Returns: undefined }
      run_rls_security_audit: { Args: never; Returns: Json }
      upsert_runtime_error: {
        Args: {
          p_error_id: string
          p_error_name: string
          p_error_message: string
          p_fingerprint: string
          p_source?: string | null
          p_severity?: string | null
          p_stack_trace?: string | null
          p_component_stack?: string | null
          p_url?: string | null
          p_user_agent?: string | null
          p_app_version?: string | null
          p_metadata?: Json | null
        }
        Returns: number
      }
      test_rls_policies: { Args: never; Returns: string[] }
      use_reset_token: {
        Args: { p_ip_address?: unknown; p_token_hash: string }
        Returns: boolean
      }
      get_metricas_de_entrega: {
        Args: { p_from: string; p_hoje: string }
        Returns: Json
      }
      get_entregas_por_motorista: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_mapa_de_calor_de_entregas: {
        Args: { p_from: string }
        Returns: Json
      }
      get_performance_por_periodo: {
        Args: { p_from: string; p_to: string }
        Returns: {
          total: number
          completed: number
          cancelled: number
          measured: number
          on_time: number
          avg_duration_minutes: number | null
          avg_delay_minutes: number | null
          total_cost: number | null
          pod_required: number
          pod_received: number
        }[]
      }
      web_vitals_resumo: {
        Args: { _horas?: number }
        Returns: {
          metric: string
          samples: number
          p50: number
          p75: number
          fora_do_bom: number
        }[]
      }
      registrar_eventos_navegacao: {
        Args: { _eventos: Json }
        Returns: number
      }
      navegacao_visao_geral: {
        Args: { _horas?: number }
        Returns: {
          to_path: string
          visitas: number
          voltar_app: number
          voltar_navegador: number
          becos_sem_saida: number
          cliques_de_frustracao: number
          ms_mediana_troca: number | null
          rota_nova: boolean | null
        }[]
      }
      limpar_eventos_de_navegacao_antigos: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      navegacao_tarefas_resumo: {
        Args: { _semanas?: number }
        Returns: {
          task_id: string
          semana: string
          amostras: number
          p50: number
          p90: number
        }[]
      }
      navegacao_wizard_funil: {
        Args: { _horas?: number }
        Returns: {
          passo: string
          iniciaram: number
          concluiram: number
          abandonaram: number
        }[]
      }
      navegacao_profundidade_largura: {
        Args: { _dias?: number }
        Returns: {
          papel: string
          sessoes: number
          rotas_distintas: number
          profundidade_media: number | null
          profundidade_p50: number | null
          profundidade_p90: number | null
        }[]
      }
      navegacao_rotas_sem_visita: {
        Args: { _rotas: string[]; _dias?: number }
        Returns: {
          rota: string
        }[]
      }
      navegacao_heatmap_cliques: {
        Args: { _dias?: number }
        Returns: {
          rota: string
          viewport: string
          celula: string
          cliques: number
        }[]
      }
      navegacao_experimentos: {
        Args: { _dias?: number }
        Returns: {
          experimento: string
          variante: string
          usuarios: number
          sessoes: number
          cliques_no_voltar: number
          cliques_no_fab: number
          tarefas_concluidas: number
          voltar_do_navegador: number
          rage_clicks: number
          cliques_canto_inferior: number
          usuarios_com_fab: number
        }[]
      }
      corrida_devolver_aprovacao: {
        Args: { p_id: string }
        Returns: boolean
      }
      corrida_teto_inicial: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      corrida_teto_vigente: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      corrida_definir_teto: {
        Args: {
          p_valor: number
          p_motivo?: string | null
        }
        Returns: number
      }
      corrida_ja_aprovada: {
        Args: {
          p_valor: number
          p_quotation_id: string
        }
        Returns: boolean
      }
      corrida_criar_pendencia: {
        Args: {
          p_idempotencia_key: string
          p_valor_cotado: number
          p_teto_vigente: number
          p_motivo: string
          p_quotation_id?: string | null
        }
        Returns: string
      }
      corrida_aprovar: {
        Args: {
          p_id: string
          p_aprovador?: string | null
        }
        Returns: Database["public"]["Tables"]["corrida_aprovacoes"]["Row"]
      }
      corrida_recusar: {
        Args: {
          p_id: string
          p_motivo?: string | null
          p_decididor?: string | null
        }
        Returns: Database["public"]["Tables"]["corrida_aprovacoes"]["Row"]
      }
      corrida_consumir_aprovacao: {
        Args: {
          p_id: string
          p_valor: number
        }
        Returns: boolean
      }
      corrida_avaliar_teto: {
        Args: {
          p_valor: number
          p_idempotencia: string
          p_quotation_id: string
          p_stops: Json
          p_stops_metadata?: Json | null
          p_solicitante?: string | null
        }
        Returns: {
          status: string
          aprovacao_id: string | null
          motivo: string | null
          motivo_descricao: string | null
          valor: number | null
          teto: number | null
        }[]
      }
      corrida_ponto_na_grandesp: {
        Args: {
          p: Json
        }
        Returns: boolean
      }
      corrida_uid: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      corrida_texto_motivo: {
        Args: {
          p_motivo: string
        }
        Returns: string
      }
      corrida_consumir_aprovacao_para_criar: {
        Args: {
          p_aprovacao_id: string
          p_valor: number
        }
        Returns: {
          resultado: string
          aprovacao_id: string | null
        }[]
      }
};