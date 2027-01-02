import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.89.0";
import { comRequestId, logger, requestIdAtual } from "../_shared/logger.ts";
import { requestIdFrom } from "../_shared/request-id.ts";
import {
  buildErrorBody,
  errorCodeForStatus,
  jsonResponse,
  errorResponse,
  parseJsonBody,
  resolveContractVersion,
  validateContract,
} from "../_shared/contract.ts";
import { getSchema } from "../_shared/schemas.ts";
import { trackContractUsage } from "../_shared/telemetry.ts";
import {
  escapeHtml,
  missingTemplateVars,
  renderTemplate,
  type TemplateVars,
} from "../_shared/template.ts";
import {
  isWithinQuietHours,
  nextAllowedTime,
  QUIET_HOURS_ALERT_TYPES,
  type QuietHours,
} from "./quiet-hours.ts";
import {
  type SendOptions,
  zappChannelFromEnv,
} from "../_shared/channels/zapp.ts";
import {
  FLAGS_INTEGRACAO,
  integracaoAtiva,
  type LeitorFlag,
} from "../_shared/resilienciaIntegracao.ts";
import { resolverDestinosColaborador } from "../_shared/messaging/colaboradores-dp.ts";
import { smsChannelFromEnv } from "../_shared/channels/sms.ts";
import {
  loadMessagingSettings,
  type ReadClient,
} from "../_shared/messaging/registry.ts";
import { DEFAULT_TIMEOUT_MS, postRaw } from "../_shared/http.ts";
import { dispatchSms } from "./sms-dispatch.ts";
import {
  DEDUP_SEVERITY_FREE_EVENTS,
  DRIVER_RATE_LIMIT,
  deveFallbackImediatoSms,
  isRateLimited,
  rateLimitRecipientFilter,
  needsImmediateFallback,
  RATE_LIMIT_EXEMPT_EVENTS,
} from "../_shared/messaging/router.ts";

import { buildClientMessageId, buildCorrelation } from "./message-id.ts";
import {
  comLinkCanonico,
  linkCanonicoDaNotificacao,
} from "../_shared/links-canonicos.ts";
import {
  isWhatsAppGroupJid,
  maskPhone,
  normalizeGroupJid,
  normalizePhone,
} from "../_shared/phone.ts";
import {
  normalizeRecipients,
  resolveChannelDestination,
  recipientKey,
  unionRecipients,
} from "./recipients.ts";
import {
  buildStaticMapRequestFromRows,
  fetchStaticMap,
  shouldAttachStaticMap,
} from "./static-map.ts";

import { corsFor } from "../_shared/cors.ts";
import { requireRole } from "../_shared/auth.ts";
import { isFallbackChannelSuportado } from "./fallback-channels.ts";
import { escalacaoAutorizada, isServiceRoleCaller, skipDedupAutorizado } from "./escalation.ts";
import {
  aplicarNomeDoContato,
  payloadDoReenvio,
} from "./quiet-hours-payload.ts";
import { contractSchemaResponse } from "../_shared/describe.ts";
import { remetenteObrigatorio } from "../_shared/emailSender.ts";

/**
 * Nome do contato do pedido para o reenvio noturno (item 763).
 *
 * `geo_evaluate_tracking` (20261122130100:484-492) monta `metadata.recipients[0].name`
 * com `pickup_contact_name`/`supplier_contact` (coleta) ou o nome da parada
 * (entrega). O reenvio passa a recompor esse nome a partir do banco em vez de
 * confiar no que o chamador mandou.
 */
async function nomeDoContatoDoPedido(
  // `createClient` devolve SupabaseClient<any, "public">; anotar o tipo exato
  // quebraria o check (schema "public" nao cabe em `never`).
  supabase: { from: ReturnType<typeof createClient>["from"] },
  metadata: Record<string, unknown> | null | undefined,
): Promise<string | null> {
  const md = (metadata ?? {}) as Record<string, unknown>;
  const ref = typeof md.order_ref === "string" ? md.order_ref.trim() : "";
  if (!ref) return null;

  const { data: pedido } = await supabase
    .from("lalamove_orders")
    .select("pickup_contact_name, supplier_contact")
    .eq("lalamove_id", ref)
    .maybeSingle();
  if (!pedido) return null;
  const campos = pedido as Record<string, unknown>;
  for (const campo of ["pickup_contact_name", "supplier_contact"]) {
    const valor = campos[campo];
    if (typeof valor === "string" && valor.trim()) return valor.trim();
  }
  return null;
}

/** Arredonda o resultado de um envio para o status persistido em `order_geo_events`. */
function geoDeliveryStatus(results: Array<{ success: boolean }>): string {
  if (results.length === 0) return "no_recipient";
  return results.some((r) => r.success) ? "sent" : "failed";
}

/** Carrega a janela de horário permitido (`geo_defaults`, linha única `id=true`). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function loadQuietHours(supabase: any): Promise<QuietHours | null> {
  const { data, error } = await supabase
    .from("geo_defaults")
    .select("quiet_hours_start, quiet_hours_end, quiet_hours_tz")
    .eq("id", true)
    .maybeSingle();
  if (error || !data) return null;
  return {
    start: String(data.quiet_hours_start),
    end: String(data.quiet_hours_end),
    tz: data.quiet_hours_tz,
  };
}

interface NotificationRequest {
  alert_id: string;
  type: string;
  severity: "INFO" | "WARNING" | "CRITICAL";
  title: string;
  message: string;
  order_id?: string;
  driver_id?: string;
  metadata?: Record<string, unknown>;
}

serve((req) => {
  // AT-14: o request-id vem no header; sem ele, UUID novo para o log nao ficar orfao.
  const requestId = requestIdFrom(req);
  return comRequestId(requestId, async () => {
  const contractRes = contractSchemaResponse(req, "send-notification");
  if (contractRes) return contractRes;
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsFor(req) });
  }

  /**
   * `verify_jwt = true` (supabase/config.toml:25) so exige sessao valida: um
   * `viewer` autenticado conseguia disparar `title`/`message` arbitrarios nos
   * canais configurados (WhatsApp/e-mail/Slack/Zapp) como se fosse alerta do
   * sistema. Os gatilhos privilegiados ja eram de service_role
   * (`escalacaoAutorizada`, `skipDedupAutorizado`, `recipients`), mas o ENVIO
   * em si nao tinha gate de papel nenhum.
   *
   * Papeis do enum `app_role`: admin, manager, operator, viewer. O corte em
   * operator+ e o mesmo de `send-manual-message/index.ts:85`, que tambem e
   * envio disparado por gente; `requireRole` libera service_role sem consultar
   * `user_roles` (_shared/auth.ts:74-79), entao as 8 edges que chamam esta aqui
   * (job-worker, escalate-alerts, lalamove-webhook, lalamove-api e as demais)
   * seguem passando.
   */
  const auth = await requireRole(req, ["operator", "manager", "admin"], corsFor(req));
  if (auth.error) return auth.error;

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );
    // Etapa 121: o seletor de provedor em `messaging_settings` vale tambem
    // para o envio direto e para a contingencia imediata, nao so no fallback
    // do job-worker.
    const messagingSettings = await loadMessagingSettings(
      supabase as unknown as ReadClient,
    );
    const smsProvider = messagingSettings.smsProvider;

    const version = resolveContractVersion(req);
    trackContractUsage("send-notification", version);
    const parsedBody = await parseJsonBody(req, version);
    if (!parsedBody.ok) {
      return errorResponse(parsedBody, corsFor(req));
    }

    const validation = validateContract(
      getSchema("send-notification", version),
      parsedBody.value,
      version,
    );
    if (!validation.ok) {
      logger.error(
        "[Notification] Invalid request body:",
        validation.body.error.fields,
      );
      return errorResponse(validation, corsFor(req));
    }

    const { alert_id, type, severity, title, message, order_id, driver_id } =
      validation.data as {
        alert_id: string;
        type: string;
        severity: "INFO" | "WARNING" | "CRITICAL";
        title: string;
        message: string;
        order_id?: string | null;
        driver_id?: string | null;
      };
    const extra = validation.data as {
      metadata?: Record<string, unknown> | null;
      dedup_key?: string | null;
      skip_dedup?: boolean | null;
      is_escalation?: boolean | null;
      // Só existe no contrato v2 (etapa 66).
      recipients?: unknown;
    };
    const metadata = extra.metadata;
    /**
     * `is_escalation` fura a deduplicacao (reconta o alerta e volta a avisar),
     * entao nao pode ser um botao que qualquer usuario autenticado aperta: o
     * `verify_jwt` desta edge aceita sessao comum. So o chamador de servico
     * (cron/edge com service_role) liga a escalacao.
     */
    const isEscalation = escalacaoAutorizada(extra.is_escalation, req);
    if (extra.is_escalation === true && !isEscalation) {
      logger.warn(
        "[Notification] is_escalation ignorado: chamador nao e service_role",
      );
    }

    // Item 16: `skip_dedup` tambem pula a deduplicacao, entao vale a mesma
    // regra da escalacao — so o chamador de servico. Pedido de sessao comum e
    // ignorado (o alerta segue com dedup normal em vez de virar 403: quem ja
    // mandava alerta continua mandando, sem poder repetir).
    const furaDedup = skipDedupAutorizado(extra.skip_dedup, req);
    if (extra.skip_dedup === true && !furaDedup) {
      logger.warn(
        "[Notification] skip_dedup ignorado: chamador nao e service_role",
      );
    }

    logger.log(
      `[Notification] Sending ${severity} alert: ${type}${
        isEscalation ? " (ESCALATION)" : ""
      }`,
    );

    // ── Deduplication ──────────────────────────────────────────────────────
    // Escalations always bypass dedup (they are intentional re-sends).
    if (!isEscalation && !furaDedup) {
      // Etapa 94: evento de rastreio nao leva a severidade na chave — o ETA
      // oscila entre WARNING e CRITICAL a cada atualizacao de posicao e cada
      // oscilacao abria uma mensagem nova para o mesmo pedido.
      const dedupKey = extra.dedup_key ||
        (DEDUP_SEVERITY_FREE_EVENTS.has(type)
          ? `${type}:${order_id ?? driver_id ?? "global"}`
          : `${type}:${order_id ?? driver_id ?? "global"}:${severity}`);
      /**
       * Etapa 220: quem manda a chave decide a janela. O `dedup_key` explicito
       * do aviso ao fornecedor tem granularidade de hora, entao a marca vale a
       * hora inteira — com 300 s fixos o aviso voltaria no ciclo seguinte.
       */
      const dedupWindowSeconds = extra.dedup_key ? 3600 : 300;
      const { data: dedupRows, error: dedupError } = await supabase.rpc(
        "claim_alert_notification",
        { p_dedup_key: dedupKey, p_alert_type: type, p_window_seconds: dedupWindowSeconds },
      );
      if (dedupError) {
        logger.error(
          "[Notification] Dedup RPC failed, proceeding:",
          dedupError,
        );
      } else {
        const claim = Array.isArray(dedupRows) ? dedupRows[0] : dedupRows;
        if (claim && claim.should_send === false) {
          logger.log(
            `[Notification] Suppressed by dedup: ${dedupKey} (x${claim.occurrence_count})`,
          );
          await recordGeoEventStatus(supabase, metadata, "skipped");
          return jsonResponse({
            success: true,
            suppressed: true,
            dedup_key: dedupKey,
            occurrence_count: claim.occurrence_count,
          }, 200, { ...corsFor(req), "Content-Type": "application/json" }, resolveContractVersion(req));
        }
      }
    }

    // ── Horário de silêncio (D3) ────────────────────────────────────────────
    // Alertas geo-disparados para o fornecedor/cliente não saem fora de
    // 07:00-20:00 America/Sao_Paulo (docs/planos/PLANO_GOOGLE_MAPS_100_ETAPAS.md,
    // etapa 58). Em vez de descartar, reenfileira em job_queue para o próximo
    // horário permitido — o cron `process-job-queue` (1 min) chama este mesmo
    // endpoint de novo quando `next_retry_at` vencer. `metadata.always_send`
    // (motorista chegou, gravado por `geo_emit_event`) e escalonamento
    // (`is_escalation`) sempre furam a janela.
    if (
      QUIET_HOURS_ALERT_TYPES.has(type) && metadata?.always_send !== true &&
      !isEscalation
    ) {
      const quietHours = await loadQuietHours(supabase);
      if (quietHours && !isWithinQuietHours(new Date(), quietHours)) {
        const runAt = nextAllowedTime(new Date(), quietHours);
        const chamadorDeServico = isServiceRoleCaller(req);
        // Item 763 (segunda parte): o nome do contato em metadata.recipients[0]
        // e escrita do chamador e viaja no reenvio como service_role. Quando o
        // chamador nao e servico, o nome vem do pedido no banco.
        const nomeDoContato = chamadorDeServico
          ? null
          : await nomeDoContatoDoPedido(supabase, metadata);
        const payload = payloadDoReenvio(
          validation.data as Record<string, unknown>,
          metadata as Record<string, unknown>,
          chamadorDeServico,
        );
        if (!chamadorDeServico) {
          aplicarNomeDoContato(payload, nomeDoContato);
        }
        const { error: deferError } = await supabase.from("job_queue").insert({
          type: "notification",
          // Repassa o corpo validado inteiro: remontar campo a campo perdia
          // `recipients` (contrato v2), `dedup_key`, `skip_dedup` e `channels`,
          // então o aviso reenfileirado saía só para os destinatários fixos.
          // Item 763: o worker reenvia como `service_role`, então `recipients`
          // ad-hoc de chamador comum não podem viajar no payload.
          payload,
          priority: 3,
          max_attempts: 3,
          dedup_key: `deferred:${alert_id}`,
          next_retry_at: runAt.toISOString(),
          metadata: {
            source: "send-notification:quiet_hours",
            deferred_from: new Date().toISOString(),
            // AT-14: o reenvio noturno mantem o mesmo fio de rastreio do aviso original.
            ...(requestIdAtual() ? { request_id: requestIdAtual() } : {}),
          },
        });
        // 23505 = já existe reenvio pendente para este alerta (dedup_key) — não é erro.
        if (deferError && (deferError as { code?: string }).code !== "23505") {
          logger.error(
            "[Notification] Falha ao reenfileirar fora do horário de silêncio:",
            deferError,
          );
        } else {
          logger.log(
            `[Notification] ${type} fora do horário de silêncio — reenfileirado para ${runAt.toISOString()}`,
          );
        }
        await recordGeoEventStatus(supabase, metadata, "deferred");
        return jsonResponse({
          success: true,
          deferred: true,
          run_at: runAt.toISOString(),
        }, 200, { ...corsFor(req), "Content-Type": "application/json" }, resolveContractVersion(req));
      }
    }

    const results: Array<
      { channel: string; success: boolean; error?: string }
    > = [];

    /**
     * Etapa 236: contadores por motivo do desfecho dos envios da configuracao.
     * A contingencia so pode ser liberada por **falha**; dedup e opt-out sao
     * supressao deliberada e nao podem virar segundo canal.
     */
    let deliveredCount = 0;
    let suppressedCount = 0;
    const SUPPRESSION_ERRORS = new Set([
      "opted_out",
      "rate_limited",
      "invalid_phone",
    ]);
    const acct = (success: boolean, error?: string): void => {
      if (success) deliveredCount += 1;
      else if (error && SUPPRESSION_ERRORS.has(error)) suppressedCount += 1;
    };

    // ── Etapa 68: imagem do trajeto no WhatsApp ────────────────────────────
    // Só `DRIVER_APPROACHING_*` leva mapa, e só quando o pedido tem coordenada.
    // A imagem é gerada uma vez por alerta (não por destinatário) e é opcional:
    // orçamento estourado ou provedor desligado ⇒ o texto sai sozinho.
    let mediaDataUrl: string | null = null;
    if (shouldAttachStaticMap(type) && order_id) {
      const [{ data: orderRow }, { data: trackingRow }] = await Promise.all([
        supabase.from("lalamove_orders")
          .select(
            "pickup_latitude, pickup_longitude, delivery_latitude, delivery_longitude",
          )
          .eq("id", order_id).maybeSingle(),
        supabase.from("active_tracking")
          .select("current_latitude, current_longitude, expected_route")
          .eq("order_id", order_id).maybeSingle(),
      ]);
      const staticOptions = buildStaticMapRequestFromRows(
        orderRow,
        trackingRow,
      );
      if (staticOptions) {
        mediaDataUrl = await fetchStaticMap({
          invoke: async (body) => {
            const { data, error } = await supabase.functions.invoke(
              "geo-gateway",
              { body },
            );
            if (error) {
              let detail = error.message ?? String(error);
              try {
                const raw = await (error as { context?: Response }).context
                  ?.text?.();
                if (raw) detail = raw.slice(0, 300);
              } catch { /* corpo indisponível */ }
              throw new Error(`geo-gateway: ${detail}`);
            }
            return data;
          },
        }, staticOptions);
      } else {
        logger.log(
          `[Notification] Sem coordenada para imagem em ${type} (pedido ${order_id}) — só texto`,
        );
      }
    }

    // Dispatch a single channel to a single recipient, logging the outcome.
    const dispatch = async (
      channel: string,
      recipient: string,
      effectiveMessage: string = message,
      role: string = "recipient",
      extra?: { collaboratorEmail?: string | null },
    ): Promise<{ success: boolean; error?: string }> => {
      // Etapa 174: o opt-out mora aqui, no ponto unico de saida — nao nos laços
      // de destinatario. O laço de `fallback_recipients` chama `dispatch` por
      // fora dos dois laços que ja checavam, e quem pediu para parar de receber
      // continuava sendo avisado pelo canal de contingencia (exposicao de LGPD).
      // Etapa 236: todo desfecho (inclusive supressao) passa por aqui.
      try {
        const r = await dispatchUnaccounted(channel, recipient, effectiveMessage, role, extra);
        acct(r.success, r.error);
        return r;
      } catch (e) {
        acct(false);
        throw e;
      }
    };

    const dispatchUnaccounted = async (
      channel: string,
      recipient: string,
      effectiveMessage: string,
      role: string = "recipient",
      extra?: { collaboratorEmail?: string | null },
    ): Promise<{ success: boolean; error?: string }> => {
      const isGroupDestination = channel === "whatsapp" && isWhatsAppGroupJid(recipient);
      if (!isGroupDestination && (channel === "whatsapp" || channel === "sms")) {
        if (await isPhoneOptedOut(recipient)) {
          logger.log(
            `[Notification] Destinatário em opt-out ignorado no despacho: ${channel}`,
          );
          const optedOut = { success: false, error: "opted_out" };
          results.push({ channel: `${channel}:${recipient}`, ...optedOut });
          await recordNotificationLog(
            supabase,
            alert_id,
            channel,
            recipient,
            false,
            "opted_out",
          );
          return optedOut;
        }
        // Etapa 95: teto do motorista — vale para o caminho ad-hoc e o de
        // `alert_configurations`, e so quando o destino e o proprio motorista.
        if (await isDriverRateLimited(recipient)) {
          logger.log(
            `[Notification] Limite de ${DRIVER_RATE_LIMIT.maxMessages}/10min atingido para o motorista — ${channel} ignorado`,
          );
          const limited = { success: false, error: "rate_limited" };
          results.push({ channel: `${channel}:${recipient}`, ...limited });
          await recordNotificationLog(
            supabase,
            alert_id,
            channel,
            recipient,
            false,
            "rate_limited",
          );
          return limited;
        }
      }
      let result: { success: boolean; error?: string };
      switch (channel) {
        case "whatsapp":
          // Etapa 86/89: id estável do evento + correlação, para o callback do
          // Zapp (etapa 96) casar a linha do ledger e não duplicar mensagem.
          result = await sendWhatsApp(
            recipient,
            severity,
            title,
            effectiveMessage,
            order_id ?? undefined,
            driver_id ?? undefined,
            mediaDataUrl,
            actionLink,
            {
              clientMessageId: buildClientMessageId({
                orderId: order_id,
                event: type,
                role,
                phone: recipient,
                alertId: alert_id,
              }),
              correlation: buildCorrelation(
                { orderId: order_id, event: type, role, phone: recipient },
                "whatsapp",
              ),
              ...(extra?.collaboratorEmail
                ? { collaboratorEmail: extra.collaboratorEmail }
                : {}),
            },
          );
          break;
        case "email":
          result = await sendEmail(
            recipient,
            severity,
            title,
            effectiveMessage,
            order_id ?? undefined,
            driver_id ?? undefined,
            actionLink,
          );
          break;
        case "slack":
          result = await sendSlack(
            recipient,
            severity,
            title,
            effectiveMessage,
            order_id ?? undefined,
            driver_id ?? undefined,
            actionLink,
          );
          break;
        case "sms":
          result = await sendSms(
            recipient,
            title,
            effectiveMessage,
            order_id ?? undefined,
            shareLink,
            smsProvider,
            supabase,
          );
          break;
        case "zapp_grupo":
          // Grupo de trabalho do WhatsApp: mesmo `client_message_id` estável do
          // evento (o JID entra no hash), para reenvio do worker não duplicar.
          result = await sendZappGroup(
            recipient,
            severity,
            title,
            effectiveMessage,
            order_id ?? undefined,
            driver_id ?? undefined,
            actionLink,
            {
              clientMessageId: buildClientMessageId({
                orderId: order_id,
                event: type,
                role,
                phone: recipient,
                alertId: alert_id,
              }),
              correlation: buildCorrelation(
                { orderId: order_id, event: type, role, phone: recipient },
                "zapp_grupo",
              ),
            },
          );
          break;
        case "n8n":
          result = await sendN8NWebhook(recipient, {
            type,
            severity,
            title,
            message: effectiveMessage,
            order_id: order_id ?? undefined,
            driver_id,
            action_url: actionLink,
            metadata,
          });
          break;
        default:
          result = { success: false, error: `Unsupported channel: ${channel}` };
      }

      // Etapa 91: recusa definitiva do WhatsApp (numero invalido, instancia fora,
      // destinatario bloqueado) nao espera o fallback temporizado — o texto sai
      // por SMS agora, senao o motorista so descobre que perdeu a entrega quando
      // o cliente liga. Motivo transitorio (429/5xx) continua no WhatsApp.
      const waErrorCode = (result as { errorCode?: string }).errorCode;
      if (
        // Grupo não tem telefone: JID `@g.us` nunca vira SMS.
        channel === "whatsapp" && !isGroupDestination && !result.success &&
        // Etapa 174: SMS desligado pelo operador nao pode ser cobrado por aqui.
        deveFallbackImediatoSms({
          waErrorCode,
          smsConfigurado: !!smsChannelFromEnv(undefined, undefined, smsProvider),
          smsDesligado: isChannelDisabled("sms"),
        })
      ) {
        logger.log(
          `[WhatsApp] ${waErrorCode} — contingencia imediata por SMS (etapa 91)`,
        );
        const smsResult = await sendSms(
          recipient,
          title,
          effectiveMessage,
          order_id ?? undefined,
          shareLink,
          smsProvider,
          supabase,
        );
        await recordNotificationLog(
          supabase,
          alert_id,
          "sms",
          recipient,
          smsResult.success,
          smsResult.error,
        );
        results.push({ channel: `sms:${recipient}`, ...smsResult });
        if (smsResult.success) result = { success: true };
      }

      results.push({ channel: `${channel}:${recipient}`, ...result });
      await recordNotificationLog(
        supabase,
        alert_id,
        channel,
        recipient,
        result.success,
        result.error,
      );
      return result;
    };

    // Get alert configurations for this type. Fetch all rows (not just
    // is_enabled=true) so we can tell "channel explicitly disabled" apart
    // from "no config exists for this type" below.
    const { data: allConfigsForType, error: configsError } = await supabase
      .from("alert_configurations")
      .select("*")
      .eq("alert_type", type);

    if (configsError) {
      logger.error(
        `[Notification] Failed to load alert_configurations for ${type}:`,
        configsError,
      );
      // M-029: erro de banco devolvia lista vazia, indistinguivel de "nao ha configuracao".
      // O worker marcava o job COMPLETED. Devolver erro deixa o job ir para FAILED/PENDING.
      return jsonResponse({
        error: { code: "CONFIG_LOAD_FAILED", message: "Nao foi possivel carregar alert_configurations", fields: [] },
      }, 500, { ...corsFor(req), "Content-Type": "application/json" }, resolveContractVersion(req));
    }

    const configRows = (allConfigsForType ?? []) as Array<
      Record<string, unknown>
    >;
    const notifyFieldByChannel: Record<string, string> = {
      whatsapp: "notify_whatsapp",
      sms: "notify_sms",
      email: "notify_email",
      slack: "notify_slack",
      zapp_grupo: "notify_zapp_group",
      zapp: "notify_zapp_message",
      n8n: "notify_n8n_webhook",
    };
    // A channel is "explicitly disabled" when configs exist for this alert type
    // but none of them has it enabled — distinct from no config existing at all.
    const isChannelDisabled = (channel: string): boolean => {
      const field = notifyFieldByChannel[channel];
      if (!field || configRows.length === 0) return false;
      return !configRows.some((c) =>
        c.is_enabled === true && c[field] === true
      );
    };

    // ── Variáveis de template (etapa 67 do plano Google) ───────────────────
    // `geo_evaluate_tracking` grava em metadata tudo que o template precisa
    // (order_ref, driver_*, share_link, endereços, distance_m, eta_min) e o
    // nome do contato em metadata.recipients[0].name. Sem isso o operador
    // editava `alert_configurations.message_template` na UI e o texto enviado
    // continuava sendo o do trigger.
    const templateVars: TemplateVars = {};
    if (metadata && typeof metadata === "object") {
      const md = metadata as Record<string, unknown>;
      for (
        const key of [
          "order_ref",
          "driver_name",
          "driver_plate",
          "share_link",
          "pickup_address",
          "delivery_address",
          "static_map_url",
        ]
      ) {
        const v = md[key];
        if (typeof v === "string" || typeof v === "number") {
          templateVars[key as never] = v as never;
        }
      }
      if (typeof md.distance_m === "number") {
        templateVars.distance_m = md.distance_m;
      }
      if (typeof md.eta_min === "number") templateVars.eta_min = md.eta_min;
      const r0 = Array.isArray(md.recipients) ? md.recipients[0] : null;
      if (r0 && typeof r0 === "object") {
        const role = (r0 as Record<string, unknown>).role;
        const name = (r0 as Record<string, unknown>).name;
        if (typeof name === "string" && name) {
          if (role === "delivery_contact") {
            templateVars.delivery_contact_name = name;
          } else templateVars.pickup_contact_name = name;
        }
      }
    }

    // Etapa 125: o link de acompanhamento vai no SMS mesmo que o template nao o
    // inclua — SMS nao leva o mapa estatico, entao sem link o aviso nao mostra
    // trajeto nenhum.
    const shareLink = typeof templateVars.share_link === "string" &&
        templateVars.share_link.trim() !== ""
      ? templateVars.share_link.trim()
      : null;

    // Item 511 (etapa 162): o aviso leva o link canonico do item (pedido,
    // aprovacao, motorista ou alerta), para o alerta no WhatsApp/e-mail abrir
    // a tela certa em um clique em vez de cair no painel. Vai como variavel
    // `{{action_link}}` do template e como linha "Abrir" nos canais.
    const actionLink = linkCanonicoDaNotificacao({
      orderId: order_id,
      driverId: driver_id,
      alertId: alert_id,
    });
    if (actionLink) templateVars.action_link = actionLink;

    // Template de nivel de tipo, usado nos destinatarios ad-hoc (metadata.recipients),
    // que nao tem linha de config propria para consultar.
    const typeTemplate = configRows
      .map((c) => c.message_template)
      .find((t): t is string => typeof t === "string" && t.trim() !== "") ??
      null;
    // Item 511: destinatario ad-hoc sem template recebe o texto do alerta mais o
    // link canonico; com template, quem decide e `{{action_link}}`.
    const adHocMessage = typeTemplate
      ? renderTemplate(typeTemplate, templateVars)
      : comLinkCanonico(message, actionLink);

    // Ad-hoc recipients supplied by the caller (e.g. the geo-foundation
    // trigger notifying an order's pickup/delivery contact, or
    // check-driver-alerts notifying a supplier). Independent of
    // alert_configurations, since these recipients vary per request and
    // have no reason to live in a static per-type config row — but an
    // operator-disabled channel still wins over an ad-hoc recipient.
    //
    // Etapa 66: os dois conjuntos **se unem**, não se substituem. O pedido vem
    // do corpo v2 (`recipients`) ou do `metadata.recipients` do v1; a
    // deduplicação por canal+destino evita que o mesmo telefone cadastrado na
    // configuração e presente no pedido receba o alerta duas vezes.
    const requestRecipients = isServiceRoleCaller(req)
      ? normalizeRecipients(extra.recipients)
      : [];
    // Opt-out (etapa 60 do plano Google): notification_optouts guarda o telefone
    // de quem pediu para parar de receber. `is_phone_opted_out` respeita o prefixo
    // de nono digito e DDI, entao a comparacao nao depende da formatacao.
    // Etapa 174: cache por requisicao. O opt-out passou a ser conferido tambem
    // dentro de `dispatch` (o laço de `fallback_recipients` pula os laços que
    // ja checavam), e sem o cache o mesmo telefone pagaria duas RPCs.
    const optOutMemo = new Map<string, boolean>();
    const isPhoneOptedOut = async (to: string): Promise<boolean> => {
      const memo = optOutMemo.get(to);
      if (memo !== undefined) return memo;
      try {
        const { data, error } = await supabase.rpc("is_phone_opted_out", {
          p_phone: to,
        });
        if (error) {
          logger.error(
            "[Notification] Opt-out check failed, proceeding:",
            error,
          );
          return false;
        }
        optOutMemo.set(to, data === true);
        return data === true;
      } catch (e) {
        logger.error("[Notification] Opt-out check threw, proceeding:", e);
        return false;
      }
    };

    /**
     * Etapa 95: teto de 6 mensagens automaticas por motorista a cada 10 min.
     * O limite e por PESSOA, nao por pedido: um motorista com 20 entregas no
     * dia recebe o mesmo teto. Por isso a checagem so vale quando o destino e
     * o telefone do proprio motorista — fornecedor e cliente seguem sem teto.
     *
     * Fonte do numero: `drivers.phone` (o `driver_id` vem no payload). Conta
     * `alerts_sent` porque o ledger novo (etapa 73) ainda nao esta em uso, e a
     * tabela nao tem `driver_id` (migration 20251224143803) — `recipient`
     * guarda o destino exato enviado, que e o que precisa ser contado.
     * Falha de leitura nao bloqueia: sem o dado o alerta sai, porque calar o
     * motorista por erro de infraestrutura custa mais que a rajada.
     */
    let driverPhoneCache: Promise<string | null> | null = null;
    const loadDriverPhone = (): Promise<string | null> => {
      if (!driver_id) return Promise.resolve(null);
      if (driverPhoneCache) return driverPhoneCache;
      driverPhoneCache = (async () => {
        try {
          const { data, error } = await supabase
            .from("drivers")
            .select("phone")
            .eq("id", driver_id)
            .maybeSingle();
          if (error) {
            logger.error(
              "[Notification] Falha ao ler telefone do motorista:",
              error,
            );
            return null;
          }
          return (data as { phone?: string | null } | null)?.phone ?? null;
        } catch (e) {
          logger.error("[Notification] Telefone do motorista indisponivel:", e);
          return null;
        }
      })();
      return driverPhoneCache;
    };

    const isDriverRateLimited = async (recipient: string): Promise<boolean> => {
      if (!driver_id) return false;
      if ((RATE_LIMIT_EXEMPT_EVENTS as readonly string[]).includes(type)) {
        return false;
      }
      const digits = (v: string | null | undefined) =>
        (v ?? "").replace(/\D/g, "");
      const driverDigits = digits(await loadDriverPhone());
      const targetDigits = digits(recipient);
      // Destino que nao e o motorista (fornecedor, cliente, operacao) nao entra
      // no teto — senao um pedido barulhento silenciaria o cliente.
      if (
        !driverDigits || !targetDigits ||
        !targetDigits.endsWith(driverDigits.slice(-11))
      ) return false;
      try {
        const since = new Date(Date.now() - DRIVER_RATE_LIMIT.windowMs)
          .toISOString();
        /**
         * Etapa 221: filtrar no banco pelo telefone E.164 do motorista em vez de
         * trazer a janela inteira. Linhas antigas (gravadas antes da normalizacao
         * na escrita) nao casam com o `.eq`; o `.or` as recupera pelo sufixo para
         * o teto nao subcontar enquanto a base nao estiver toda normalizada.
         */
        const driverPhone = normalizePhone(driverDigits);
        const filtro = rateLimitRecipientFilter(driverPhone, driverDigits);
        const { data, error } = await supabase
          .from("alerts_sent")
          .select("sent_at, recipient")
          .gte("sent_at", since)
          .or(filtro)
          .order("sent_at", { ascending: false })
          .limit(DRIVER_RATE_LIMIT.maxMessages + 1);
        if (error) {
          logger.error(
            "[Notification] Rate limit query failed, proceeding:",
            error,
          );
          return false;
        }
        const recentSends = ((data ?? []) as Array<
          { sent_at: string | null; recipient: string | null }
        >)
          .filter((r) => {
            const d = digits(r.recipient);
            return d !== "" && d.endsWith(driverDigits.slice(-11));
          })
          .map((r) => (r.sent_at ? new Date(r.sent_at) : null))
          .filter((d): d is Date => d !== null && !Number.isNaN(d.getTime()));
        return isRateLimited({ recentSends, now: new Date(), event: type });
      } catch (e) {
        logger.error("[Notification] Rate limit check threw, proceeding:", e);
        return false;
      }
    };

    const metadataRecipients = isServiceRoleCaller(req)
      ? normalizeRecipients(metadata?.recipients)
      : [];
    const orderRecipients = unionRecipients(
      requestRecipients,
      metadataRecipients,
    );
    /** Já despachado nesta requisição — guarda contra o mesmo destino repetido. */
    const orderRecipientsDelivered = new Set<string>();

    for (const r of orderRecipients) {
      const channel = r.channel;
      if (isChannelDisabled(channel)) {
        logger.log(
          `[Notification] Ad-hoc recipient skipped: ${channel} disabled by alert_configurations for ${type}`,
        );
        continue;
      }
      // Etapa 59 (D1): o trigger grava `to` cru do cadastro — `(41) 99999-8888`,
      // `+55 41 ...`, ou máscara `****`. O provedor de WhatsApp quer E.164; sem
      // normalizar, o envio falha com 400 e o alerta morre sem rastro útil.
      let destination = r.to;
      if (channel === "whatsapp" || channel === "sms") {
        const normalized = normalizePhone(destination);
        if (!normalized) {
          logger.log(
            `[Notification] Ad-hoc recipient with unusable phone dropped: ${
              JSON.stringify({ channel, to: destination })
            }`,
          );
          continue;
        }
        destination = normalized;
        if (await isPhoneOptedOut(destination)) {
          logger.log(`[Notification] Ad-hoc recipient opted out: ${channel}`);
          results.push({
            channel: `${channel}:opted_out`,
            success: false,
            error: "opted_out",
          });
          continue;
        }
      }
      if (orderRecipientsDelivered.has(recipientKey(channel, destination))) {
        logger.log(
          `[Notification] Destinatário repetido ignorado: ${channel}:${destination}`,
        );
        continue;
      }
      orderRecipientsDelivered.add(recipientKey(channel, destination));
      // `role` do destinatário entra na chave de idempotência (etapa 89): o
      // mesmo telefone pode ser contato de coleta e de entrega no mesmo pedido
      // e isso são duas mensagens distintas.
      await dispatch(channel, destination, adHocMessage, r.role ?? "recipient");
    }

    const configs = configRows.filter((c) => c.is_enabled);

    if (!configs || configs.length === 0) {
      logger.log(`[Notification] No active configurations for: ${type}`);
      const successCount = results.filter((r) => r.success).length;
      const failCount = results.filter((r) => !r.success).length;
      // Sem linha ativa em alert_configurations o alerta não sai por canal nenhum.
      // Antes isso retornava success:true sem deixar rastro e o alerta morria em
      // silêncio em `alerts` (foi o caso de 1.306 INTEGRATION_FAILURE sem entrega).
      if (successCount === 0) {
        await recordNotificationLog(
          supabase,
          alert_id,
          "none",
          "",
          false,
          `Sem canal de notificação ativo em alert_configurations para ${type}`,
        );
      }
      await recordGeoEventStatus(
        supabase,
        metadata,
        geoDeliveryStatus(results),
      );
      return jsonResponse({
        success: true,
        message: "No notification channels configured",
        results,
        summary: { sent: successCount, failed: failCount },
      }, 200, { ...corsFor(req), "Content-Type": "application/json" }, resolveContractVersion(req));
    }

    /** Destinos já despachados pelas linhas de `alert_configurations`. */
    const configRecipientsDelivered = new Set<string>();

    for (const config of configs) {
      const cfg = config as {
        notify_whatsapp?: boolean;
        whatsapp_numbers?: string[];
        notify_email?: boolean;
        email_addresses?: string[];
        notify_slack?: boolean;
        slack_channels?: string[];
        notify_zapp_group?: boolean;
        zapp_group_jids?: string[];
        notify_zapp_message?: boolean;
        zapp_recipients?: string[];
        notify_n8n_webhook?: boolean;
        n8n_webhook_url?: string;
        escalation_email_addresses?: string[];
        escalation_whatsapp_numbers?: string[];
        escalation_slack_channels?: string[];
        fallback_channel?: string | null;
        fallback_recipients?: string[];
        message_template?: string | null;
      };

      // Template editado pelo operador vence o texto montado pelo trigger.
      // Placeholder sem valor é preservado (renderTemplate) e logado abaixo,
      // para o operador ver o gap em vez de receber "undefined" no WhatsApp.
      let effectiveMessage = message;
      if (
        typeof cfg.message_template === "string" &&
        cfg.message_template.trim() !== ""
      ) {
        effectiveMessage = renderTemplate(cfg.message_template, templateVars);
        // Template que nao cita `{{action_link}}` recebe o link no fim: o aviso
        // chega acionavel sem o operador reescrever 22 configuracoes.
        if (!cfg.message_template.includes("action_link")) {
          effectiveMessage = comLinkCanonico(effectiveMessage, actionLink);
        }
        const missing = missingTemplateVars(cfg.message_template, templateVars);
        if (missing.length > 0) {
          logger.log(
            `[Notification] Template de ${type} sem valor para: ${
              missing.join(", ")
            }`,
          );
        }
      }

      // On escalation, prefer escalation recipients (fall back to normal ones).
      const whatsappNumbers = isEscalation
        ? (cfg.escalation_whatsapp_numbers?.length
          ? cfg.escalation_whatsapp_numbers
          : (cfg.whatsapp_numbers ?? []))
        : (cfg.whatsapp_numbers ?? []);
      const emailAddresses = isEscalation
        ? (cfg.escalation_email_addresses?.length
          ? cfg.escalation_email_addresses
          : (cfg.email_addresses ?? []))
        : (cfg.email_addresses ?? []);
      // Etapa 130 do plano de mensageria: `sms_numbers` existe em
      // `alert_configurations` desde a migration `20251224181640` e nunca era lido
      // — SMS configurado pela UI simplesmente não saía.
      const smsNumbers: string[] =
        (cfg as { sms_numbers?: string[] }).sms_numbers ?? [];
      const slackChannels = isEscalation
        ? (cfg.escalation_slack_channels?.length
          ? cfg.escalation_slack_channels
          : (cfg.slack_channels ?? []))
        : (cfg.slack_channels ?? []);

      let anyAttempted = false;
      let anySucceeded = false;

      // Etapa 66: a configuração **une** com o que o pedido já pediu, não
      // substitui. Um destino que o pedido já recebeu nesta requisição não é
      // reenviado, e o mesmo destino repetido dentro da própria config também
      // não. Sem isso o contato da coleta podia receber o alerta duas vezes
      // quando estava nos dois lugares.
      const dispatchIfNew = async (
        channel: string,
        rawDestination: string,
        // E-mail do colaborador: e por ele que a porta do Zapp resolve o contato
        // no espelho do DP (o telefone e o caminho legado).
        extra?: { collaboratorEmail?: string | null },
      ) => {
        anyAttempted = true;
        // Etapa 69: a configuração guarda o telefone como o operador digitou.
        // Antes, o normalizado só servia para dedup e opt-out — o valor cru ia
        // para o provedor, que descartava `(41) 99999-8888` sem DDI. Aqui o
        // destino é reatribuído uma única vez, como no laço ad-hoc.
        let destination = rawDestination;
        // Grupo de trabalho: JID `@g.us` não é telefone — a resolução em
        // `resolveChannelDestination` preserva o JID nos dois ramos.
        if (channel === "whatsapp" || channel === "sms") {
          const normalized = resolveChannelDestination(channel, rawDestination);
          if (!normalized) {
            logger.log(
              `[Notification] Destinatário da configuração com telefone inutilizável foi descartado: ${
                JSON.stringify({ channel, phone: rawDestination })
              }`,
            );
            results.push({
              channel: `${channel}:invalid_phone`,
              success: false,
              error: "invalid_phone",
            });
            // Sem isto o descarte só existia no log da edge: o histórico não
            // mostrava que o contato cadastrado nunca recebe.
            await recordNotificationLog(
              supabase,
              alert_id,
              channel,
              rawDestination,
              false,
              "invalid_phone",
            );
            return;
          }
          destination = normalized;
        }
        // A configuração guarda o telefone como o operador digitou; o pedido
        // chega já em E.164. Sem normalizar dos dois lados, o mesmo contato
        // entraria na dedup como dois destinos diferentes.
        const comparable = destination;
        const key = recipientKey(channel, comparable);
        if (
          orderRecipientsDelivered.has(key) ||
          configRecipientsDelivered.has(key)
        ) {
          logger.log(
            `[Notification] Destinatário repetido ignorado: ${channel}:${destination}`,
          );
          return;
        }
        configRecipientsDelivered.add(key);
        // Etapa 92: o opt-out vale para **todo** canal, não só para os
        // destinatários ad-hoc. Antes disso, quem pedia para parar de receber
        // continuava sendo avisado quando o telefone vinha de
        // `alert_configurations` — o caminho mais comum em produção.
        // Grupo não tem opt-out (quem sai é o participante, não o destino).
        if (
          (channel === "whatsapp" || channel === "sms") &&
          !isWhatsAppGroupJid(destination)
        ) {
          const optedPhone = destination;
          if (await isPhoneOptedOut(optedPhone)) {
            logger.log(
              `[Notification] Destinatário em opt-out ignorado: ${channel}`,
            );
            results.push({
              channel: `${channel}:opted_out`,
              success: false,
              error: "opted_out",
            });
            return;
          }
        }
        // Destino que vem de `alert_configurations`, não de um contato do
        // pedido: o papel é a própria config, para não colidir na chave de
        // idempotência com o mesmo telefone enviado como contato de coleta.
        const r = await dispatch(
          channel,
          destination,
          effectiveMessage,
          "config",
          extra,
        );
        anySucceeded = anySucceeded || r.success;
      };

      // WhatsApp
      if (cfg.notify_whatsapp && whatsappNumbers.length > 0) {
        for (const number of whatsappNumbers) {
          await dispatchIfNew("whatsapp", number);
        }
      }

      // Email
      if (cfg.notify_email && emailAddresses.length > 0) {
        for (const email of emailAddresses) {
          await dispatchIfNew("email", email);
        }
      }

      // SMS (contingência do WhatsApp — etapas 119/120)
      if (
        (cfg as { notify_sms?: boolean }).notify_sms && smsNumbers.length > 0
      ) {
        for (const number of smsNumbers) {
          await dispatchIfNew("sms", number);
        }
      }

      // Slack
      if (cfg.notify_slack && slackChannels.length > 0) {
        for (const channel of slackChannels) {
          await dispatchIfNew("slack", channel);
        }
      }

      // Grupos de trabalho do WhatsApp (regra do dono, 14/12/2026: aviso a
      // colaborador sai no contato e aviso a equipe sai no grupo, ambos pelo
      // Zapp). O Bitrix24 segue fora do despacho: colaborador recebe por
      // `notify_zapp_message` (bloco abaixo).
      const zappGroupJids = cfg.zapp_group_jids ?? [];
      if (cfg.notify_zapp_group && zappGroupJids.length > 0) {
        for (const jid of zappGroupJids) {
          await dispatchIfNew("zapp_grupo", jid);
        }
      }

      // Colaboradores (DP): decisão do dono (14/12/2026) — aviso a colaborador
      // da Promo Brindes sai no contato individual do WhatsApp do Zapp Web V2,
      // nunca mais por tarefa no Bitrix24. `zapp_recipients` aceita telefone com
      // DDI, e-mail (telefone resolvido no espelho do DP, `ext_colaboradores`)
      // ou JID de grupo; o envio usa os canais que já preferem o Zapp e mantêm
      // opt-out, dedup e ledger. Substitui o bloco `notify_bitrix24_task`.
      const zappRecipients = cfg.zapp_recipients ?? [];
      if (cfg.notify_zapp_message && zappRecipients.length > 0) {
        anyAttempted = true;
        const plano = await resolverDestinosColaborador(supabase, zappRecipients);
        for (const destino of plano.destinos) {
          if (destino.tipo === "grupo") {
            await dispatchIfNew("zapp_grupo", destino.grupo);
            continue;
          }
          await dispatchIfNew("whatsapp", destino.telefone, {
            collaboratorEmail: destino.email,
          });
        }
        // `recipient_unmapped`: sem telefone no espelho (ou valor inválido), o
        // motivo fica explícito no ledger do alerta em vez de silêncio.
        if (plano.semDestino.length > 0) {
          const pendentes = plano.semDestino.join(",");
          results.push({
            channel: "zapp_message",
            success: false,
            error: "recipient_unmapped",
          });
          acct(false, "recipient_unmapped");
          await recordNotificationLog(
            supabase,
            alert_id,
            "zapp_message",
            plano.semDestino[0],
            false,
            `recipient_unmapped: ${pendentes}`,
          );
        }
      }

      // N8N Webhook
      if (cfg.notify_n8n_webhook && cfg.n8n_webhook_url) {
        anyAttempted = true;
        const r = await dispatchUnaccounted(
          "n8n",
          cfg.n8n_webhook_url,
          effectiveMessage,
        );
        acct(r.success, r.error);
        anySucceeded = anySucceeded || r.success;
      }

      // ── Fallback channel ────────────────────────────────────────────────
      // When every configured channel failed (or none was configured but a
      // fallback exists), attempt the contingency channel so alerts are not lost.
      // Etapa 236: contingencia so quando nada saiu E nada foi suprimido de
      // proposito. Antes, dedup/opt-out deixavam `anyAttempted=true` com
      // `anySucceeded=false` e isso era lido como "tudo falhou" — o contato que
      // ja tinha recebido (ou que pediu para sair) era alcancado de novo.
      const needFallback = deliveredCount === 0 && suppressedCount === 0;
      if (needFallback && cfg.fallback_channel) {
        const fallbackRecipients = cfg.fallback_recipients ?? [];
        // O CHECK de fallback_channel so aceita os canais de `dispatch` desde
        // 20261221150000 (o valor 'bitrix24' saiu do banco junto com o canal).
        // A recusa aqui, com motivo, e o que registra em alerts_sent para o
        // alerta nao sumir sem rastro quando a configuracao antiga reaparecer.
        if (!isFallbackChannelSuportado(cfg.fallback_channel)) {
          logger.error(
            `[Notification] fallback_channel '${cfg.fallback_channel}' nao e valido como canal de contingencia ` +
              `(use WhatsApp via Zapp: notify_whatsapp + whatsapp_numbers); nenhum fallback enviado`,
          );
          await recordNotificationLog(
            supabase,
            alert_id,
            cfg.fallback_channel,
            (fallbackRecipients[0] ?? ""),
            false,
            `fallback_channel '${cfg.fallback_channel}' nao suportado como contingencia`,
          );
        } else if (fallbackRecipients.length > 0) {
          logger.log(
            `[Notification] Triggering fallback channel: ${cfg.fallback_channel}`,
          );
          for (const recipient of fallbackRecipients) {
            // Etapa 69: o fallback também recebia o valor cru.
            let fallbackTo = recipient;
            if (
              cfg.fallback_channel === "whatsapp" ||
              cfg.fallback_channel === "sms"
            ) {
              const normalized = normalizePhone(recipient);
              if (!normalized) {
                logger.log(
                  `[Notification] Fallback com telefone inutilizável foi descartado: ${
                    JSON.stringify({ channel: cfg.fallback_channel })
                  }`,
                );
                continue;
              }
              fallbackTo = normalized;
            }
            await dispatch(
              cfg.fallback_channel,
              fallbackTo,
              effectiveMessage,
            );
          }
        } else {
          logger.log(
            "[Notification] Fallback channel set but no recipients configured",
          );
        }
      }
    }

    const successCount = results.filter((r) => r.success).length;
    const failCount = results.filter((r) => !r.success).length;

    // Configuração ativa, porém nenhum canal com destinatário (ex.: notify_whatsapp
    // ligado e whatsapp_numbers vazio, e-mail/slack/n8n desligados): nada foi
    // enviado. Registra o motivo em alerts_sent para o alerta não sumir sem rastro.
    if (successCount === 0 && failCount === 0) {
      await recordNotificationLog(
        supabase,
        alert_id,
        "none",
        "",
        false,
        `Configuração ativa para ${type} sem canal com destinatário — nada foi enviado`,
      );
    }

    // Mark the alert as escalated so the escalation worker does not re-process it.
    if (isEscalation) {
      await supabase
        .from("alerts")
        .update({ escalated_at: new Date().toISOString(), escalation_level: 1 })
        .eq("id", alert_id);
    }

    logger.log(
      `[Notification] Done: ${successCount} sent, ${failCount} failed`,
    );

    await recordGeoEventStatus(supabase, metadata, geoDeliveryStatus(results));

    return jsonResponse({
      success: true,
      escalation: isEscalation,
      results,
      summary: { sent: successCount, failed: failCount },
    }, 200, { ...corsFor(req), "Content-Type": "application/json" }, resolveContractVersion(req));
  } catch (error: unknown) {
    logger.error("Notification Internal Error:", error);
    // Falha sai no envelope unico do contrato (code/message/fields), igual ao
    // 422 da validacao: antes este 500 saia como `{ error: "texto" }`.
    const versao = resolveContractVersion(req);
    return jsonResponse(buildErrorBody(errorCodeForStatus(500), "Internal server error", [], versao), 500, { ...corsFor(req), "Content-Type": "application/json" }, versao);
  }
  }).then((resposta) => {
    const headers = new Headers(resposta.headers);
    headers.set("x-request-id", requestId);
    return new Response(resposta.body, {
      status: resposta.status,
      statusText: resposta.statusText,
      headers,
    });
  });
});
// Contrato com o trigger geo (`geo_emit_event`): o evento nasce com
// `notification_status='queued'` e nada o atualizava — ficava "queued" para
// sempre, mesmo depois de o send-notification rodar. Fechamos o ciclo aqui,
// só quando o chamador informou `geo_event_id` no metadata (caminho do trigger).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function recordGeoEventStatus(
  supabase: any,
  metadata: Record<string, unknown> | null | undefined,
  status: string,
): Promise<void> {
  const geoEventId = metadata?.geo_event_id;
  if (typeof geoEventId !== "string") return;
  try {
    await supabase
      .from("order_geo_events")
      .update({
        notification_status: status,
        notified_at: new Date().toISOString(),
      })
      .eq("id", geoEventId)
      .eq("notification_status", "queued");
  } catch (e) {
    logger.error("Failed to update order_geo_events status:", e);
  }
}

// Record notification in DB - using any for supabase client to avoid type conflicts
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function recordNotificationLog(
  supabase: any,
  alertId: string,
  channel: string,
  recipient: string,
  success: boolean,
  errorMessage?: string,
): Promise<void> {
  try {
    await supabase.from("alerts_sent").insert({
      alert_id: alertId,
      channel,
      // Etapa 221: sempre E.164 para o teto por motorista filtrar no banco.
      recipient: normalizePhone(recipient) ?? recipient,
      status: success ? "sent" : "failed",
      sent_at: success ? new Date().toISOString() : null,
      error_message: errorMessage,
    });
  } catch (e) {
    logger.error("Failed to record notification:", e);
  }
}

// Keep original function for compatibility
async function recordNotification(
  supabase: ReturnType<typeof createClient>,
  alertId: string,
  channel: string,
  recipient: string,
  success: boolean,
  errorMessage?: string,
): Promise<void> {
  await recordNotificationLog(
    supabase,
    alertId,
    channel,
    recipient,
    success,
    errorMessage,
  );
}

function getSeverityEmoji(severity: string): string {
  switch (severity) {
    case "CRITICAL":
      return "🚨";
    case "WARNING":
      return "⚠️";
    case "INFO":
      return "ℹ️";
    default:
      return "📢";
  }
}

/**
 * Destino para log: telefone mascarado (LGPD) ou rótulo de grupo. O JID de
 * grupo identifica a equipe, não uma pessoa - mascarar não faria sentido e o
 * `maskPhone` devolvia `null`, que virava "numero invalido" no log.
 */
function describirDestino(number: string): string {
  return isWhatsAppGroupJid(number)
    ? "grupo"
    : (maskPhone(number) ?? "numero invalido");
}

// WhatsApp via Evolution API
/**
 * Destino para log: telefone mascarado (LGPD) ou `grupo` quando o destino é JID
 * de grupo de trabalho — grupo não tem telefone para mascarar.
 */
function maskDestino(raw: string): string {
  return maskPhone(raw) ?? (isWhatsAppGroupJid(raw) ? "grupo" : "numero invalido");
}

// Item 191: kill-switch do Zapp por feature flag (`integracao_zapp_ativa`).
// Desligada, o canal Zapp nao e montado e o despacho segue para o Evolution.
// Leitura em cache de 30s; sem credencial de service role a flag nao e lida
// e o canal segue ligado (fail-open da parada de emergencia).
let cacheFlagZapp: { valor: boolean; expiraEm: number } | null = null;

async function zappIntegracaoAtiva(): Promise<boolean> {
  const agora = Date.now();
  if (cacheFlagZapp && agora < cacheFlagZapp.expiraEm) return cacheFlagZapp.valor;
  let valor = true;
  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (url && key) {
    try {
      const leitor = createClient(url, key) as unknown as LeitorFlag;
      valor = await integracaoAtiva(leitor, FLAGS_INTEGRACAO.zapp);
    } catch {
      valor = true;
    }
  }
  cacheFlagZapp = { valor, expiraEm: agora + 30_000 };
  return valor;
}

async function sendWhatsApp(
  number: string,
  severity: string,
  title: string,
  message: string,
  orderId?: string,
  driverId?: string,
  mediaDataUrl?: string | null,
  actionLink?: string | null,
  options?: SendOptions,
  fetchImpl: typeof fetch = fetch,
): Promise<{ success: boolean; error?: string }> {
  const evolutionUrl = Deno.env.get("EVOLUTION_API_URL");
  const evolutionKey = Deno.env.get("EVOLUTION_API_KEY");
  const instanceName = Deno.env.get("EVOLUTION_INSTANCE_NAME") || "lalamove";

  // Etapa 69 do plano Google Maps: o Zapp (WhatsApp Web da Promo Brindes) entra
  // como canal preferencial quando `ZAPP_API_URL`/`ZAPP_API_KEY` existem. Sem os
  // secrets o factory devolve null e o Evolution continua sendo o caminho —
  // nenhum dos dois configurado é o único caso de falha.
  const zapp = (await zappIntegracaoAtiva()) ? zappChannelFromEnv() : null;
  if (zapp) {
    const emoji = getSeverityEmoji(severity);
    const text = `${emoji} *${title}*\n\n${message}\n\n` +
      (orderId ? `📦 *Pedido:* ${orderId}\n` : "") +
      (driverId ? `🚗 *Motorista:* ${driverId}\n` : "") +
      (actionLink ? `🔗 ${actionLink}\n` : "") +
      `\n⏰ ${new Date().toLocaleString("pt-BR")}`;
    // Etapa 68: com imagem do trajeto o caption leva o texto e o mapa vai anexo;
    // sem `sendMedia` no canal, cai no texto puro.
    const zappResult = mediaDataUrl && zapp.sendMedia
      ? await zapp.sendMedia(number, mediaDataUrl, text, options)
      : await zapp.sendText(number, text, options);
    if (zappResult.success) {
      logger.log(
        `[WhatsApp] Sent via Zapp to ${describirDestino(number)}${
          mediaDataUrl ? " (com imagem)" : ""
        }` +
          (zappResult.providerMessageId
            ? ` id=${zappResult.providerMessageId}`
            : ""),
      );
    } else {
      logger.error(
        `[WhatsApp] Erro no Zapp (${zappResult.errorCode ?? "sem-codigo"}/${
          zappResult.action ?? "sem-acao"
        }):`,
        zappResult.error,
      );
    }
    return zappResult;
  }

  if (!evolutionUrl || !evolutionKey) {
    logger.log("[WhatsApp] Evolution API not configured");
    return { success: false, error: "Evolution API not configured" };
  }

  try {
    const emoji = getSeverityEmoji(severity);
    // Grupo de trabalho: o Evolution também aceita JID; normalizar para dígitos
    // transformaria `...@g.us` num telefone inexistente.
    const formattedNumber = isWhatsAppGroupJid(number)
      ? number.trim()
      : number.replace(/\D/g, "");

    const text = `${emoji} *${title}*\n\n${message}\n\n` +
      (orderId ? `📦 *Pedido:* ${orderId}\n` : "") +
      (driverId ? `🚗 *Motorista:* ${driverId}\n` : "") +
      (actionLink ? `🔗 ${actionLink}\n` : "") +
      `\n⏰ ${new Date().toLocaleString("pt-BR")}`;

    // Sem prazo, uma Evolution pendurada trava o laco de destinatarios e os
    // canais seguintes nunca sao chamados.
    const response = mediaDataUrl
      ? await postRaw(`${evolutionUrl}/message/sendMedia/${instanceName}`, {
        headers: { "Content-Type": "application/json", "apikey": evolutionKey },
        body: JSON.stringify({
          number: formattedNumber,
          mediatype: "image",
          mimetype: mediaDataUrl.slice(5, mediaDataUrl.indexOf(";")),
          media: mediaDataUrl.slice(mediaDataUrl.indexOf(",") + 1),
          caption: text,
        }),
      }, DEFAULT_TIMEOUT_MS, fetchImpl)
      : await postRaw(`${evolutionUrl}/message/sendText/${instanceName}`, {
        headers: { "Content-Type": "application/json", "apikey": evolutionKey },
        body: JSON.stringify({ number: formattedNumber, text }),
      }, DEFAULT_TIMEOUT_MS, fetchImpl);

    if (!response.ok) {
      throw new Error(`Evolution API error: ${response.statusText}`);
    }

    // Etapa 142 (LGPD): o numero completo nao vai para o log.
    logger.log(
      `[WhatsApp] Sent to ${describirDestino(number)}${
        mediaDataUrl ? " (com imagem)" : ""
      }`,
    );
    return { success: true };
  } catch (error: any) {
    logger.error("[WhatsApp] Error:", error);
    return { success: false, error: error?.message || "Unknown error" };
  }
}

// Mensagem em grupo de trabalho (regra do dono, 14/12/2026: aviso a equipe sai
// no grupo do WhatsApp, pelo Zapp). Grupo nao tem fallback: o JID `<digitos>@g.us`
// so existe no WhatsApp, entao sem canal Zapp o resultado e erro explicito — o
// despacho registra a falha em vez de fingir entrega.
async function sendZappGroup(
  groupId: string,
  severity: string,
  title: string,
  message: string,
  orderId?: string,
  driverId?: string,
  actionLink?: string | null,
  options?: SendOptions,
): Promise<{ success: boolean; error?: string }> {
  const zapp = (await zappIntegracaoAtiva()) ? zappChannelFromEnv() : null;
  if (!zapp || !zapp.sendGroup) {
    logger.log("[ZappGrupo] Zapp API not configured");
    return { success: false, error: "Zapp API not configured" };
  }

  const emoji = getSeverityEmoji(severity);
  const text = `${emoji} *${title}*\n\n${message}\n\n` +
    (orderId ? `📦 *Pedido:* ${orderId}\n` : "") +
    (driverId ? `🚗 *Motorista:* ${driverId}\n` : "") +
    (actionLink ? `🔗 ${actionLink}\n` : "") +
    `\n⏰ ${new Date().toLocaleString("pt-BR")}`;

  // Sem `groupKey` cadastrada a porta roteia pelo JID (`group_jids`), que
  // precisa ir completo: o operador pode ter colado so o id numerico.
  const jid = isWhatsAppGroupJid(groupId)
    ? groupId.trim()
    : (normalizeGroupJid(groupId) ?? groupId);
  const result = await zapp.sendGroup(jid, text, options);
  if (result.success) {
    logger.log(
      `[ZappGrupo] Sent to ${groupId}` +
        (result.providerMessageId ? ` id=${result.providerMessageId}` : ""),
    );
  } else {
    logger.error(
      `[ZappGrupo] Erro (${result.errorCode ?? "sem-codigo"}/${
        result.action ?? "sem-acao"
      }):`,
      result.error,
    );
  }
  return result;
}

// SMS de contingencia (etapas 119/120/124 do plano de mensageria). O canal so
// existe quando `SMS_PROVIDER_API_KEY` esta configurado: sem ele o despacho
// devolve erro explicito em vez de fingir que enviou.
async function sendSms(
  number: string,
  title: string,
  message: string,
  orderId?: string | null,
  shareLink?: string | null,
  providerOverride?: string | null,
  // So precisa do `rpc`; o tipo cheio do `createClient` nao cabe (schema "public" em `never`).
  supabase?: { rpc: ReturnType<typeof createClient>["rpc"] },
): Promise<{ success: boolean; error?: string }> {
  const channel = smsChannelFromEnv(undefined, undefined, providerOverride);
  const result = await dispatchSms({
    channel,
    number,
    title,
    message,
    orderId,
    shareLink,
  });
  if (result.success) {
    logger.log(
      `[SMS] Sent via ${channel?.name} to ${
        maskPhone(number) ?? "numero invalido"
      } (${result.segments ?? "?"} segmento(s))`,
    );
    // Consumo do caminho legado: sem isto o SMS de contingencia gasta sem
    // aparecer no painel de mensageria nem no teto mensal.
    try {
      // `rpc` sem tipagem de banco no arquivo: o cast fica na chamada.
      const { error } = (await supabase?.rpc(
        "record_messaging_usage",
        {
          p_channel: "sms",
          p_provider: channel?.name ?? null,
          p_messages: 1,
          p_segments: result.segments ?? 1,
          p_cost_cents: 0,
        } as never,
      )) ?? { error: null };
      if (error) logger.error("[SMS] Falha ao registrar consumo:", error);
    } catch (error) {
      logger.error("[SMS] Falha ao registrar consumo:", error);
    }
    return { success: true };
  }
  logger.error(
    `[SMS] Erro no ${channel?.name ?? "provedor nao configurado"}:`,
    result.error,
  );
  return { success: false, error: result.error };
}

// Email via Resend
async function sendEmail(
  email: string,
  severity: string,
  title: string,
  message: string,
  orderId?: string,
  driverId?: string,
  actionLink?: string | null,
  fetchImpl: typeof fetch = fetch,
): Promise<{ success: boolean; error?: string }> {
  const resendKey = Deno.env.get("RESEND_API_KEY");

  if (!resendKey) {
    logger.log("[Email] Resend API not configured");
    return { success: false, error: "Resend API not configured" };
  }

  // `remetenteObrigatorio` lanca: sem esta guarda a falta de `EMAIL_FROM` saia
  // como "Erro desconhecido" em vez do motivo real.
  let remetente: string;
  try {
    remetente = remetenteObrigatorio();
  } catch (error) {
    const motivo = error instanceof Error ? error.message : String(error);
    logger.error("[Email] Remetente nao configurado:", motivo);
    return { success: false, error: motivo };
  }

  try {
    const colorMap: Record<string, string> = {
      "CRITICAL": "#dc2626",
      "WARNING": "#f59e0b",
      "INFO": "#3b82f6",
    };

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <div style="background: ${
      colorMap[severity] || "#3b82f6"
    }; color: white; padding: 20px; border-radius: 8px 8px 0 0;">
          <h1 style="margin: 0; font-size: 20px;">${
      getSeverityEmoji(severity)
    } ${escapeHtml(title)}</h1>
        </div>
        <div style="background: #f9fafb; padding: 20px; border: 1px solid #e5e7eb; border-top: none; border-radius: 0 0 8px 8px;">
          <p style="color: #374151; line-height: 1.6; margin: 0 0 16px 0;">${escapeHtml(message)}</p>
          ${
      orderId
        ? `<p style="color: #6b7280; margin: 4px 0;"><strong>Pedido:</strong> ${escapeHtml(orderId)}</p>`
        : ""
    }
          ${
      driverId
        ? `<p style="color: #6b7280; margin: 4px 0;"><strong>Motorista:</strong> ${escapeHtml(driverId)}</p>`
        : ""
    }
          ${
      actionLink
        ? `<p style="margin: 16px 0 0 0;"><a href="${escapeHtml(actionLink)}" style="display: inline-block; background: ${
          colorMap[severity] || "#3b82f6"
        }; color: #ffffff; text-decoration: none; padding: 10px 18px; border-radius: 6px; font-weight: 600;">Abrir no sistema</a></p>`
        : ""
    }
          <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 16px 0;" />
          <p style="color: #9ca3af; font-size: 12px; margin: 0;">Enviado em: ${
      new Date().toLocaleString("pt-BR")
    }</p>
        </div>
      </div>
    `;

    const response = await postRaw("https://api.resend.com/emails", {
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${resendKey}`,
      },
      body: JSON.stringify({
        from: remetente,
        to: [email],
        subject: `[${severity}] ${title}`,
        html,
      }),
    }, DEFAULT_TIMEOUT_MS, fetchImpl);

    if (!response.ok) {
      throw new Error(`Resend error: ${response.statusText}`);
    }

    logger.log(`[Email] Sent to ${email}`);
    return { success: true };
  } catch (error: any) {
    logger.error("[Email] Error:", error);
    return { success: false, error: error?.message || "Unknown error" };
  }
}

// Slack webhook
async function sendSlack(
  webhookUrl: string,
  severity: string,
  title: string,
  message: string,
  orderId?: string,
  driverId?: string,
  actionLink?: string | null,
  fetchImpl: typeof fetch = fetch,
): Promise<{ success: boolean; error?: string }> {
  let url = webhookUrl;
  if (!url.startsWith("http")) {
    url = Deno.env.get("SLACK_WEBHOOK_URL") || "";
  }

  if (!url) {
    logger.log("[Slack] Webhook URL not configured");
    return { success: false, error: "Slack webhook not configured" };
  }

  try {
    const colorMap: Record<string, string> = {
      "CRITICAL": "#dc2626",
      "WARNING": "#f59e0b",
      "INFO": "#3b82f6",
    };

    const payload = {
      attachments: [{
        color: colorMap[severity] || "#6b7280",
        title: `${getSeverityEmoji(severity)} ${title}`,
        title_link: actionLink ?? undefined,
        text: message,
        fields: [
          ...(orderId
            ? [{ title: "Pedido", value: orderId, short: true }]
            : []),
          ...(driverId
            ? [{ title: "Motorista", value: driverId, short: true }]
            : []),
          { title: "Severidade", value: severity, short: true },
        ],
        footer: "Sistema de Alertas Lalamove",
        ts: Math.floor(Date.now() / 1000),
      }],
    };

    const response = await postRaw(url, {
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }, DEFAULT_TIMEOUT_MS, fetchImpl);

    if (!response.ok) {
      throw new Error(`Slack error: ${response.statusText}`);
    }

    logger.log("[Slack] Message sent");
    return { success: true };
  } catch (error: any) {
    logger.error("[Slack] Error:", error);
    return { success: false, error: error?.message || "Unknown error" };
  }
}

// N8N Webhook
async function sendN8NWebhook(
  webhookUrl: string,
  data: Record<string, unknown>,
  fetchImpl: typeof fetch = fetch,
): Promise<{ success: boolean; error?: string }> {
  if (!webhookUrl) {
    return { success: false, error: "N8N webhook URL not configured" };
  }

  try {
    // Etapa 183: o prazo vem do `timeoutMs` do postRaw (DEFAULT_TIMEOUT_MS).
    const response = await postRaw(webhookUrl, {
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...data,
        timestamp: new Date().toISOString(),
        source: "lalamove-alerts",
      }),
    }, DEFAULT_TIMEOUT_MS, fetchImpl);

    if (!response.ok) {
      throw new Error(`N8N error: ${response.statusText}`);
    }

    logger.log("[N8N] Webhook sent");
    return { success: true };
  } catch (error: any) {
    logger.error("[N8N] Error:", error?.message || "Unknown error");
    return { success: false, error: error?.message || "Unknown error" };
  }
}
