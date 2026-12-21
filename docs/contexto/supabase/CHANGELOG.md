# CHANGELOG do snapshot Supabase

Diff semântico gerado a cada coleta em que algo mudou.

## 2026-12-21 17:05 UTC

- **functions** alterado (1): `public.eventos_publicar(p_tipo text, p_origem text, p_dados jsonb, p_ids jsonb, p_chave_unica text, p_versao integer)`

## 2026-12-21 06:29 UTC

- **colunas** adicionado (50): `public.evento_destinos.ativo`, `public.evento_destinos.criado_em`, `public.evento_destinos.max_tentativas`, `public.evento_destinos.nome`, `public.evento_destinos.nome_chave`, `public.evento_destinos.segredo_env`, `public.evento_destinos.tipos`, `public.evento_destinos.url`, `public.evento_fila_saude.ativo`, `public.evento_fila_saude.com_erro`, `public.evento_fila_saude.destino`, `public.evento_fila_saude.idade_minutos`, `public.evento_fila_saude.mortos`, `public.evento_fila_saude.pendentes`, `public.evento_fila_saude.sem_destino`, `public.evento_inbox.dados`, `public.evento_inbox.evento_id`, `public.evento_inbox.ids`, `public.evento_inbox.ocorrido_em`, `public.evento_inbox.origem`, `public.evento_inbox.processado_em`, `public.evento_inbox.recebido_em`, `public.evento_inbox.tipo`, `public.evento_publicacao_falha.chave_negocio`, `public.evento_publicacao_falha.criado_em`, `public.evento_publicacao_falha.dados`, `public.evento_publicacao_falha.evento_id`, `public.evento_publicacao_falha.id`, `public.evento_publicacao_falha.ids`, `public.evento_publicacao_falha.motivo`, `public.evento_publicacao_falha.origem`, `public.evento_publicacao_falha.republicado_em`, `public.evento_publicacao_falha.tipo`, `public.evento_publicacao_falha.versao`, `public.outbox.chave_unica`, `public.outbox.dados`, `public.outbox.evento_id`, `public.outbox.ids`, `public.outbox.ocorrido_em`, `public.outbox.origem` … (+10)
- **constraints** adicionado (15): `public.evento_destinos.evento_destinos_max_tentativas_check`, `public.evento_destinos.evento_destinos_nome_chave_check`, `public.evento_destinos.evento_destinos_pkey`, `public.evento_destinos.evento_destinos_segredo_env_check`, `public.evento_destinos.evento_destinos_url_check`, `public.evento_inbox.evento_inbox_pkey`, `public.evento_publicacao_falha.evento_publicacao_falha_pkey`, `public.outbox.outbox_dados_check`, `public.outbox.outbox_ids_check`, `public.outbox.outbox_pkey`, `public.outbox.outbox_tipo_check`, `public.outbox_entregas.outbox_entregas_destino_fkey`, `public.outbox_entregas.outbox_entregas_evento_id_fkey`, `public.outbox_entregas.outbox_entregas_pkey`, `public.outbox_entregas.outbox_entregas_status_check`
- **functions** adicionado (8): `public.eventos_finalizar(p_evento_id uuid, p_destino text, p_ok boolean, p_erro text)`, `public.eventos_publicar(p_tipo text, p_origem text, p_dados jsonb, p_ids jsonb, p_chave_unica text, p_versao integer)`, `public.eventos_receber(p_evento_id uuid, p_tipo text, p_origem text, p_ocorrido_em timestamp with time zone, p_ids jsonb, p_dados jsonb)`, `public.eventos_reenfileirar(p_evento_id uuid, p_destino text)`, `public.eventos_reenviar_janela(p_destino text, p_de timestamp with time zone, p_ate timestamp with time zone)`, `public.eventos_reprocessar_entrada(p_evento_id uuid)`, `public.eventos_republicar_sem_destino(p_tipo text, p_limite integer)`, `public.eventos_reservar_lote(p_limite integer)`
- **grants** adicionado (6): `public.evento_destinos:service_role`, `public.evento_fila_saude:service_role`, `public.evento_inbox:service_role`, `public.evento_publicacao_falha:service_role`, `public.outbox:service_role`, `public.outbox_entregas:service_role`
- **indexes** adicionado (12): `public.evento_destinos_pkey`, `public.evento_inbox_pkey`, `public.evento_inbox_tipo_idx`, `public.evento_publicacao_falha_aberta_idx`, `public.evento_publicacao_falha_pkey`, `public.evento_publicacao_falha_vez_idx`, `public.outbox_entregas_destino_idx`, `public.outbox_entregas_pkey`, `public.outbox_entregas_vez_idx`, `public.outbox_pkey`, `public.outbox_tipo_chave_idx`, `public.outbox_tipo_idx`
- **lints** adicionado (6): `rls_no_policies:public.evento_destinos`, `rls_no_policies:public.evento_inbox`, `rls_no_policies:public.evento_publicacao_falha`, `rls_no_policies:public.outbox`, `rls_no_policies:public.outbox_entregas`, `view_security_definer:public.evento_fila_saude`
- **migrations** adicionado (1): `20261220013000_barramento_kit_eventos`
- **tabelas** adicionado (5): `public.evento_destinos`, `public.evento_inbox`, `public.evento_publicacao_falha`, `public.outbox`, `public.outbox_entregas`
- **views** adicionado (1): `public.evento_fila_saude`

## 2026-12-20 06:19 UTC

- **functions** alterado (4): `public.acknowledge_alert(p_alert_id uuid)`, `public.can_run_db_diagnostics(_user_id uuid)`, `public.classificar_motorista_da_fila(p_approval_id uuid, p_queue_status approval_status, p_driver_status driver_status, p_risk_level text, p_risk_score numeric, p_notes text, p_blacklist_reason text, p_whitelisted boolean)`, `public.update_updated_at_column()`
- **migrations** adicionado (1): `20270109090000_mfa_exigido_nas_tabelas_de_seguranca`
- **migrations** removido (1): `20270109090000_backfill_delay_minutes`

## 2026-12-19 06:19 UTC

- Snapshot inicial.

