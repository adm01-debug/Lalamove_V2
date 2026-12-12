import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { logger } from "../_shared/logger.ts";
import {
  errorResponse,
  parseJsonBody,
  resolveContractVersion,
  jsonResponse,
  buildErrorBody,
  ERROR_CODES,
  validateContract,
} from "../_shared/contract.ts";
import { getSchema } from "../_shared/schemas.ts";
import { trackContractUsage } from "../_shared/telemetry.ts";
import { MAX_TRACKING_AGE_MIN, POD_ALERT_LOOKBACK_HOURS, isTrackingFresh, isWithinLookbackHours } from "../_shared/guardian-freshness.ts";
import { notifyDriver } from "../_shared/messaging/notify-driver.ts";
import {
  sendConfirmationEscalations,
  sendConfirmationNudges,
  sendScheduledReminders,
} from "../_shared/messaging/auto-notices.ts";
import { runMessagingOpsAlerts } from "../_shared/messaging/ops-alerts.ts";

import { corsFor } from "../_shared/cors.ts";
import { requireCronCaller } from "../_shared/dispatcher.ts";
import { pickAlertRuleRows } from "../_shared/alert-rule.ts";
import { contractSchemaResponse } from "../_shared/describe.ts";
import { runMessagingOpsAlerts } from "../_shared/messaging/ops-alerts.ts";
import { dispatchAlertChannel } from "../_shared/messaging/ops-alert-channel.ts";

// Default configuration values
const DEFAULT_STOPPED_WARNING_MINUTES = 5;
const DEFAULT_STOPPED_CRITICAL_MINUTES = 10;

/**
 * Precedencia do limiar de "motorista parado": ajuste do pedido > configuracao
 * do alerta na tela (config.warning_minutes / config.critical_minutes) >
 * constante de fabrica. O critico configurado vale como esta; sem ele, o
 * critico e o dobro do aviso, nunca abaixo do padrao de fabrica.
 */
export function resolveStalledThresholds(
  orderThresholdMinutes: number | null | undefined,
  config: { warning_minutes?: number; critical_minutes?: number } | null | undefined,
): { warningThreshold: number; criticalThreshold: number } {
  const warningThreshold = orderThresholdMinutes ||
    config?.warning_minutes ||
    DEFAULT_STOPPED_WARNING_MINUTES;
  const criticalThreshold = config?.critical_minutes ??
    Math.max(DEFAULT_STOPPED_CRITICAL_MINUTES, warningThreshold * 2);
  return { warningThreshold, criticalThreshold };
}
const DEFAULT_POD_DEADLINE_MINUTES = 30;

interface AlertConfig {
  alert_type: string;
  channel?: string;
  is_enabled: boolean;
  config: {
    warning_minutes?: number;
    critical_minutes?: number;
    threshold_minutes?: number;
    pod_deadline_minutes?: number;
  };
}

/**
 * Aviso ao motorista pelo motor do Bloco 7 (M9 e M10 do plano de mensageria).
 * Rota desligada, modo sombra, horario silencioso e dedup por
 * `client_message_id` ficam dentro de `notifyDriver`; aqui so garantimos que
 * uma falha de mensagem nao derrube a checagem do Guardian.
 */
// deno-lint-ignore no-explicit-any
async function avisarMotorista(supabase: any, event: string, driverId: string, orderId: string): Promise<void> {
  try {
    const result = await notifyDriver(supabase, { event, driverId, orderId });
    logger.log(`[Guardian] Aviso ${event} ao motorista: ${result.outcome}${result.reason ? ` (${result.reason})` : ''}${result.channel ? ` via ${result.channel}` : ''}`);
  } catch (error) {
    logger.error(`[Guardian] Aviso ${event} ao motorista falhou:`, error);
  }
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsFor(req) });
  }

  // DT-04: edge publicada com verify_jwt=false. So o agendador ou o service_role.
  const semPermissao = await requireCronCaller(req);
  if (semPermissao) return semPermissao;

  // A versao do contrato precisa existir no `catch` para o erro sair no
  // formato unico (422/500 com `x-contract-version`); declarada dentro do
  // `try` ela ficava fora de escopo e o tratamento de erro estourava.
  const contractVersion = resolveContractVersion(req);

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    // Contrato de entrada (formato único de erro 422 + versão v1/v2):
    // supabase/functions/_shared/contract.ts e _shared/schemas.ts.
    trackContractUsage("check-driver-alerts", contractVersion);
    const parsedBody = await parseJsonBody(req, contractVersion);
    if (!parsedBody.ok) return errorResponse(parsedBody, corsFor(req));
    const contract = validateContract(
      getSchema("check-driver-alerts", contractVersion),
      parsedBody.value,
      contractVersion,
    );
    if (!contract.ok) return errorResponse(contract, corsFor(req));
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    logger.log('Checking for driver alerts (Guardian System)...');

    // Fetch alert configurations from database
    // alert_configurations tem UNIQUE(alert_type, channel): pode existir mais
    // de uma linha por tipo. Sem ordenar, "a ultima do loop" era a linha que o
    // Postgres devolveu por acaso e o liga/desliga da tela podia nao valer.
    const { data: configsData, error: configError } = await supabase
      .from('alert_configurations')
      .select('alert_type, channel, is_enabled, config')
      .order('alert_type')
      .order('channel');

    if (configError) {
      logger.error('Error fetching alert configs:', configError);
    }

    // Parse configurations: a linha do canal da regra vence; sem ela, a
    // primeira em ordem de canal (deterministica) representa o tipo.
    const configs = pickAlertRuleRows((configsData || []) as AlertConfig[]);

    // Get settings with defaults
    const stoppedConfig = configs['DRIVER_STOPPED'] || { is_enabled: true, config: {} };
    const routeConfig = configs['ROUTE_DEVIATION'] || { is_enabled: true, config: {} };
    const podConfig = configs['MISSING_POD'] || { is_enabled: true, config: {} };
    
    const STOPPED_ALERT_ENABLED = stoppedConfig.is_enabled !== false;
    const OFF_ROUTE_ALERT_ENABLED = routeConfig.is_enabled !== false;
    const POD_ALERT_ENABLED = podConfig.is_enabled !== false;
    const POD_DEADLINE = podConfig.config?.pod_deadline_minutes || DEFAULT_POD_DEADLINE_MINUTES;

    // Fetch all active tracking records with driver and order details.
    // Só tracking ACTIVE: end_order_tracking() marca 'ENDED' e atualiza
    // last_updated, então sem este filtro um tracking encerrado voltava a
    // parecer fresco e recriava "Motorista parado há N minutos".
    const { data: trackingData, error: trackingError } = await supabase
      .from('active_tracking')
      .select(`
        *,
        driver:drivers(id, name, phone, vehicle_type),
        order:lalamove_orders(
          id, 
          lalamove_id, 
          internal_order_id, 
          customer_name, 
          pickup_address, 
          delivery_address, 
          stalled_threshold_minutes, 
          route_deviation_threshold_minutes,
          requires_pod,
          pod_received,
          status,
          actual_delivery,
          auto_notify_supplier,
          supplier_contact
        )
      `)
      .eq('tracking_status', 'ACTIVE');

    if (trackingError) {
      logger.error('Error fetching tracking data:', trackingError);
      throw trackingError;
    }

    logger.log(`Checking ${trackingData?.length || 0} active deliveries for alerts`);

    const alertsToCreate: Array<{
      type: string;
      severity: string;
      title: string;
      message: string;
      driver_id: string;
      order_id: string;
      metadata: Record<string, unknown>;
    }> = [];

    const now = new Date();
    let skippedStale = 0;

    for (const tracking of trackingData || []) {
      // Tracking sem atualizacao recente nao pode virar alerta: os registros
      // nunca encerrados da sincronizacao antiga gerariam "parado ha meses".
      if (!isTrackingFresh(tracking.last_updated, now)) {
        skippedStale++;
        continue;
      }

      const driver = tracking.driver;
      const order = tracking.order;
      
      if (!driver || !order) continue;

      // Etapa 132 (M-053): pedido encerrado nao gera alerta. `end_order_tracking()`
      // marca o tracking como 'ended', mas uma linha que escapou (ou um evento
      // posterior do webhook) deixava o pedido concluido/cancelado recebendo
      // "motorista parado", "desvio de rota" e ate WhatsApp ao fornecedor sobre
      // uma entrega que ja acabou. Mesmo vocabulario usado no job-worker.
      const orderStatus = String(order.status ?? '').toUpperCase();
      if (['COMPLETED', 'CANCELLED', 'CANCELED', 'REJECTED', 'EXPIRED', 'DELIVERED'].includes(orderStatus)) {
        continue;
      }

      const driverName = driver.name || 'Motorista desconhecido';
      const orderIdDisplay = order.internal_order_id || order.lalamove_id || tracking.order_id;

      // 1. Check for long stops (Guardian stalled_threshold_minutes)
      if (STOPPED_ALERT_ENABLED && tracking.is_stopped && tracking.stopped_since) {
        const stoppedSince = new Date(tracking.stopped_since);
        const stoppedMinutes = Math.floor((now.getTime() - stoppedSince.getTime()) / (1000 * 60));
        
        // Precedencia: ajuste do pedido > configuracao do alerta na tela >
        // constante de fabrica. Antes a tela era ignorada e o critico era
        // sempre o dobro do aviso, mesmo com "minutos de critico" configurado.
        const { warningThreshold, criticalThreshold } = resolveStalledThresholds(
          order.stalled_threshold_minutes,
          stoppedConfig.config,
        );

        if (stoppedMinutes >= warningThreshold) {
          const { data: existingAlerts } = await supabase
            .from('alerts')
            .select('id, severity, metadata')
            .eq('driver_id', driver.id)
            .eq('order_id', order.id)
            .eq('type', 'DRIVER_STOPPED')
            .eq('is_dismissed', false)
            .limit(1);

          const existingAlert = existingAlerts?.[0];
          const shouldBeCritical = stoppedMinutes >= criticalThreshold;
          const newSeverity = shouldBeCritical ? 'CRITICAL' : 'WARNING';

          if (!existingAlert) {
            // M10 (etapa 110): parada longa e o gatilho da checagem ao motorista.
            // O dedup de `notifyDriver` mantem um aviso por evento e pedido.
            await avisarMotorista(supabase, 'DRIVER_STOPPED', driver.id, order.id);
            const alertData = {
              type: 'DRIVER_STOPPED',
              severity: newSeverity,
              title: `Motorista parado há ${stoppedMinutes} minutos`,
              message: `${driverName} está parado há ${stoppedMinutes} minutos durante a entrega ${orderIdDisplay}. Threshold: ${warningThreshold}min.`,
              driver_id: driver.id,
              order_id: order.id,
              metadata: { 
                stopped_minutes: stoppedMinutes, 
                threshold: warningThreshold,
                guardian_triggered: true,
                auto_resolved: false
              }
            };
            
            const { data: newAlert } = await supabase.from('alerts').insert(alertData).select().single();
            
            // Guardian: Auto-notify supplier if configured
            if (newAlert && order.auto_notify_supplier && order.supplier_contact) {
              logger.log(`[Guardian] Auto-notifying supplier ${order.supplier_contact} for order ${order.id}`);
              /**
               * Etapa 220: motorista em transito pesado oscila parado/andando; a
               * dispensa automatica apaga o alerta e cada oscilacao cria um novo,
               * reemitindo o aviso. A chave por pedido + hora limita a 1 aviso por
               * pedido por hora, independente de quantos ciclos acontecerem.
               */
              const horaDoAviso = new Date().toISOString().slice(0, 13);
              await supabase.functions.invoke('send-notification', {
                body: {
                  alert_id: newAlert.id,
                  type: 'SUPPLIER_DELAY_NOTICE',
                  severity: 'WARNING',
                  title: 'Aviso de Atraso Guardian',
                  message: `[Guardian] Olá, o motorista ${driverName} está parado há ${stoppedMinutes}min próximo à região de coleta/entrega. Pedido: ${orderIdDisplay}.`,
                  order_id: order.id,
                  dedup_key: `SUPPLIER_DELAY_NOTICE:${order.id}:${horaDoAviso}`,
                  metadata: { recipients: [{ role: 'supplier', channel: 'whatsapp', to: order.supplier_contact }] }
                }
              });
            }
          } else if (existingAlert.severity === 'WARNING' && shouldBeCritical) {
            await supabase.from('alerts').update({
              severity: 'CRITICAL',
              title: `ALERTA CRÍTICO: Motorista parado há ${stoppedMinutes} minutos`,
              message: `${driverName} atingiu o tempo CRÍTICO de parada na entrega ${orderIdDisplay}.`,
            }).eq('id', existingAlert.id);
          }
        }
      }

      // 2. Check for off-route (Guardian route_deviation_threshold_minutes)
      if (OFF_ROUTE_ALERT_ENABLED && tracking.is_on_route === false) {
        // Here we could also check duration if we had "off_route_since"
        // For now, any deviation triggers a warning
        const { data: existingAlerts } = await supabase
          .from('alerts')
          .select('id')
          .eq('driver_id', driver.id)
          .eq('order_id', order.id)
          .eq('type', 'ROUTE_DEVIATION')
          .eq('is_dismissed', false)
          .limit(1);

        if (!existingAlerts || existingAlerts.length === 0) {
          // M10 (etapa 110): desvio tambem pergunta ao motorista o que houve.
          await avisarMotorista(supabase, 'ROUTE_DEVIATION', driver.id, order.id);
          alertsToCreate.push({
            type: 'ROUTE_DEVIATION',
            severity: 'WARNING',
            title: `Desvio de Rota Detectado`,
            message: `${driverName} saiu da rota planejada para ${orderIdDisplay}.`,
            driver_id: driver.id,
            order_id: order.id,
            metadata: { location: { lat: tracking.current_latitude, lng: tracking.current_longitude } }
          });
        }
      }

      // 3. Check for Missing POD (Guardian requires_pod)
      // O aviso ao motorista (M9, motor do Bloco 7) nao depende de
      // `POD_ALERT_ENABLED`: quem decide e a rota MISSING_POD do painel de
      // mensageria. O alerta legado continua respeitando a configuracao.
      if (order.requires_pod && !order.pod_received) {
        // If order is COMPLETED but no POD received after deadline
        if (order.status === 'COMPLETED' && order.actual_delivery) {
          const deliveredAt = new Date(order.actual_delivery);
          const minutesSinceDelivery = Math.floor((now.getTime() - deliveredAt.getTime()) / (1000 * 60));

          // Pedido entregue fora da janela e historico: cobrar POD dele geraria
          // alerta critico de meses atras quando a configuracao fosse ligada.
          if (minutesSinceDelivery >= POD_DEADLINE && isWithinLookbackHours(order.actual_delivery, now, POD_ALERT_LOOKBACK_HOURS)) {
            const { data: existingAlerts } = await supabase
              .from('alerts')
              .select('id')
              .eq('order_id', order.id)
              .eq('type', 'MISSING_POD')
              .eq('is_dismissed', false)
              .limit(1);

            if (!existingAlerts || existingAlerts.length === 0) {
              if (POD_ALERT_ENABLED) {
                alertsToCreate.push({
                  type: 'MISSING_POD',
                  severity: 'CRITICAL',
                  title: `Falta Prova de Entrega (POD)`,
                  message: `Pedido ${orderIdDisplay} finalizado há ${minutesSinceDelivery} min sem foto de comprovação.`,
                  driver_id: driver.id,
                  order_id: order.id,
                  metadata: { minutes_late: minutesSinceDelivery }
                });
              }
              // Lembrete do comprovante para o motorista, sem operador no meio.
              await avisarMotorista(supabase, 'MISSING_POD', driver.id, order.id);
            }
          }
        }
      }

      // 4. Auto-dismiss alerts when conditions are resolved
      if (!tracking.is_stopped) {
        await supabase.from('alerts').update({ is_dismissed: true }).eq('driver_id', driver.id).eq('order_id', order.id).eq('type', 'DRIVER_STOPPED').eq('is_dismissed', false);
      }
      if (tracking.is_on_route === true) {
        await supabase.from('alerts').update({ is_dismissed: true }).eq('driver_id', driver.id).eq('order_id', order.id).eq('type', 'ROUTE_DEVIATION').eq('is_dismissed', false);
      }
    }

    if (skippedStale > 0) {
      logger.log(`[Guardian] ${skippedStale} tracking(s) ignorado(s) por falta de atualizacao ha mais de ${MAX_TRACKING_AGE_MIN} min`);
    }

    // M11 (etapa 111): lembrete do pedido agendado 30 min antes da coleta.
    // O cron roda a cada 2 min; o ledger de mensagens garante um por pedido.
    const reminders = await sendScheduledReminders(
      supabase,
      now,
      (event, driverId, orderId) => avisarMotorista(supabase, event, driverId, orderId),
    );
    if (reminders.sent > 0) {
      logger.log(`[Guardian] Lembretes agendados: ${reminders.sent} de ${reminders.checked}`);
    }

    // M2 (etapa 102): 2 min depois de avisar a atribuicao, pede confirmacao ao
    // motorista. Sem resposta, a cobranca de timeout fica com a etapa 102.
    const nudges = await sendConfirmationNudges(
      supabase,
      now,
      (event, driverId, orderId) => avisarMotorista(supabase, event, driverId, orderId),
    );
    if (nudges.checked > 0) {
      logger.log(`[Guardian] Confirmacao (M2): avisados ${nudges.sent} de ${nudges.checked} pedido(s) com aviso de atribuicao`);
    }

    // M2 (etapa 102): vencido o prazo de resposta da cobranca, a operacao recebe
    // o alerta interno. Rodar depois dos avisos mantem a ordem do fluxo.
    const escalations = await sendConfirmationEscalations(supabase, now);
    if (escalations.alerted > 0) {
      logger.log(`[Guardian] Confirmacao (M2): ${escalations.alerted} de ${escalations.checked} pedido(s) sem resposta viraram alerta interno`);
    }

    // Etapas 129 e 141: teto de mensageria (80 %/100 %), taxa de falha,
    // mensagem presa na fila e WhatsApp ligado sem credencial. Grava em `alerts`
    // por conta propria e nunca duplica um alerta aberto.
    const opsAlerts = await runMessagingOpsAlerts(supabase, now);
    if (opsAlerts.created.length > 0) {
      logger.log(`[Guardian] Mensageria: alerta(s) ${opsAlerts.created.join(", ")}`);
    }

    // Insert remaining new alerts (not handled individually above)
    if (alertsToCreate.length > 0) {
      await supabase.from('alerts').insert(alertsToCreate);
    }

    // Etapas 129 e 141: teto de mensageria (80 %/100 %), taxa de falha, mensagem
    // presa na fila e WhatsApp ligado sem credencial. `onCreated` entrega cada
    // alerta novo ao canal que a operacao ligou em `alert_configurations` — sem
    // isso o alerta so existiria dentro do painel.
    const opsAlerts = await runMessagingOpsAlerts(supabase, now, undefined, (draft) =>
      dispatchAlertChannel(supabase, draft)
    );
    if (opsAlerts.created.length > 0) {
      logger.log(`[Guardian] Mensageria: alerta(s) ${opsAlerts.created.join(', ')}`);
    }

    // Etapa 35: o 200 também leva `x-contract-version`.
    return jsonResponse({ success: true, created: alertsToCreate.length, reminders: reminders.sent, confirmations: nudges.sent, noConfirmations: escalations.alerted, skippedStale }, 200, { ...corsFor(req), 'Content-Type': 'application/json' }, contractVersion);

  } catch (error: unknown) {
    logger.error('Guardian check error:', error);
    // Etapa 36: 500 sem detalhe interno; o stack já foi para o console.
    return jsonResponse(
      buildErrorBody(ERROR_CODES.INTERNAL_ERROR, 'Erro interno', [], contractVersion),
      500,
      { ...corsFor(req), 'Content-Type': 'application/json' },
      contractVersion,
    );
  }
});
