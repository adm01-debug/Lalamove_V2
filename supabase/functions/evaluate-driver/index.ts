import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";
import { logger } from "../_shared/logger.ts";
import { resolveContractVersion, parseJsonBody, validateContract, errorResponse } from "../_shared/contract.ts";
import { getSchema } from "../_shared/schemas.ts";
import { trackContractUsage } from "../_shared/telemetry.ts";
import { requireRole } from "../_shared/auth.ts";

import { corsFor } from "../_shared/cors.ts";
import { checkNetworkAccess, mensagemDeRecusa } from "../_shared/networkGuard.ts";
import { riskLevelFromScore, type RiskLevel } from "../_shared/risk.ts";
import { calculateRiskAnalysis, type RiskAnalysis, type RiskFactor } from "./risk.ts";
import { contractSchemaResponse } from "../_shared/describe.ts";

// ============= TYPES =============

interface RiskRule {
  id: string;
  name: string;
  condition: {
    field: string;
    operator: string;
    value: number;
  };
  score_impact: number;
  is_active: boolean;
}

interface Driver {
  id: string;
  name: string;
  total_deliveries: number;
  completed_deliveries: number;
  failed_deliveries: number;
  cancelled_deliveries: number;
  rating: number;
  risk_score: number;
  whitelisted: boolean;
  blacklisted: boolean;
  blacklist_reason: string | null;
  status: string;
  success_rate: number;
  failure_rate: number;
  avg_delay_minutes: number;
  created_at?: string | null;
  external_rating?: number | null;
  external_total_deliveries?: number | null;
  external_success_rate?: number | null;
}

interface DriverStats {
  totalDeliveries: number;
  completedDeliveries: number;
  failedDeliveries: number;
  cancelledDeliveries: number;
  successRate: number;
  failureRate: number;
  incidentCount: number;
  avgDelayMinutes: number;
}

interface EvaluationResult {
  approved: boolean;
  requiresManualApproval: boolean;
  autoBlocked: boolean;
  riskScore: number;
  riskLevel: RiskLevel;
  riskFactors: RiskFactor[];
  riskReasons: string[];
  recommendation: string;
  actionRequired?: string;
}

// ============= RISK CALCULATOR =============
// A formula e os cortes vivem em ./risk.ts e ../_shared/risk.ts (etapa 091).

// ============= DECISION MAKER =============

function makeDecision(riskAnalysis: RiskAnalysis, stats: DriverStats): EvaluationResult {
  // Primeira entrega
  if (stats.totalDeliveries === 0) {
    return {
      approved: true,
      requiresManualApproval: true,
      autoBlocked: false,
      riskScore: riskAnalysis.score,
      riskLevel: riskAnalysis.level,
      riskFactors: riskAnalysis.factors,
      riskReasons: riskAnalysis.reasons,
      recommendation: 'Primeira entrega - APROVAR MANUALMENTE',
      actionRequired: 'MANUAL_APPROVAL'
    };
  }

  // Risco crítico
  if (riskAnalysis.level === 'CRITICAL') {
    return {
      approved: false,
      requiresManualApproval: true,
      autoBlocked: true,
      riskScore: riskAnalysis.score,
      riskLevel: riskAnalysis.level,
      riskFactors: riskAnalysis.factors,
      riskReasons: riskAnalysis.reasons,
      recommendation: 'BLOQUEAR e solicitar troca de motorista',
      actionRequired: 'CHANGE_DRIVER'
    };
  }

  // Risco alto
  if (riskAnalysis.level === 'HIGH') {
    return {
      approved: false,
      requiresManualApproval: true,
      autoBlocked: false,
      riskScore: riskAnalysis.score,
      riskLevel: riskAnalysis.level,
      riskFactors: riskAnalysis.factors,
      riskReasons: riskAnalysis.reasons,
      recommendation: 'Aprovar manualmente antes de prosseguir',
      actionRequired: 'MANUAL_APPROVAL'
    };
  }

  // Risco médio
  if (riskAnalysis.level === 'MEDIUM') {
    return {
      approved: true,
      requiresManualApproval: false,
      autoBlocked: false,
      riskScore: riskAnalysis.score,
      riskLevel: riskAnalysis.level,
      riskFactors: riskAnalysis.factors,
      riskReasons: riskAnalysis.reasons,
      recommendation: 'Aprovado com ALERTA - monitorar entrega',
      actionRequired: 'MONITOR'
    };
  }

  // Risco baixo
  return {
    approved: true,
    requiresManualApproval: false,
    autoBlocked: false,
    riskScore: riskAnalysis.score,
    riskLevel: riskAnalysis.level,
    riskFactors: riskAnalysis.factors,
    riskReasons: riskAnalysis.reasons,
    recommendation: 'Motorista confiável - aprovação automática'
  };
}

// ============= STATS CALCULATOR =============

function calculateStatsFromOrders(orders: any[]): DriverStats {
  const total = orders.length;
  const completed = orders.filter((o: any) => o.outcome === 'SUCCESS').length;
  const failed = orders.filter((o: any) => 
    o.outcome === 'FAILED' || o.outcome === 'DAMAGED' || o.outcome === 'STOLEN'
  ).length;
  const cancelled = orders.filter((o: any) => o.status === 'CANCELLED').length;

  const delays = orders
    .filter((o: any) => o.delay_minutes != null)
    .map((o: any) => o.delay_minutes as number);
  
  const avgDelay = delays.length > 0 
    ? delays.reduce((a: number, b: number) => a + b, 0) / delays.length 
    : 0;

  return {
    totalDeliveries: total,
    completedDeliveries: completed,
    failedDeliveries: failed,
    cancelledDeliveries: cancelled,
    successRate: total > 0 ? (completed / total) * 100 : 0,
    failureRate: total > 0 ? (failed / total) * 100 : 0,
    incidentCount: 0,
    avgDelayMinutes: avgDelay
  };
}

function calculateStatsFromDriver(driver: Driver): DriverStats {
  const total = driver.total_deliveries || 0;
  const completed = driver.completed_deliveries || 0;
  const failed = driver.failed_deliveries || 0;
  const cancelled = driver.cancelled_deliveries || 0;

  return {
    totalDeliveries: total,
    completedDeliveries: completed,
    failedDeliveries: failed,
    cancelledDeliveries: cancelled,
    successRate: driver.success_rate || (total > 0 ? (completed / total) * 100 : 0),
    failureRate: driver.failure_rate || (total > 0 ? (failed / total) * 100 : 0),
    incidentCount: 0,
    avgDelayMinutes: driver.avg_delay_minutes || 0
  };
}

// ============= RULE EVALUATOR =============

function evaluateCondition(driver: Driver, incidentCount: number, rule: RiskRule): boolean {
  const { field, operator, value } = rule.condition;
  
  let fieldValue: number;
  
  switch (field) {
    case 'total_deliveries':
      fieldValue = driver.total_deliveries || 0;
      break;
    case 'completed_deliveries':
      fieldValue = driver.completed_deliveries || 0;
      break;
    case 'failed_deliveries':
      fieldValue = driver.failed_deliveries || 0;
      break;
    case 'cancelled_deliveries':
      fieldValue = driver.cancelled_deliveries || 0;
      break;
    case 'rating':
      fieldValue = driver.rating || 5;
      break;
    case 'risk_score':
      fieldValue = driver.risk_score || 0;
      break;
    case 'failure_rate':
      fieldValue = driver.failure_rate || 0;
      break;
    case 'success_rate':
      fieldValue = driver.success_rate || 100;
      break;
    case 'avg_delay_minutes':
      fieldValue = driver.avg_delay_minutes || 0;
      break;
    case 'incident_count':
      fieldValue = incidentCount;
      break;
    // A-040: estes três eram oferecidos na tela de regras e caíam no `default`,
    // deixando a regra "Ativa" e muda. Implementados aqui, que é quem decide.
    case 'completion_rate': {
      const base = driver.total_deliveries || 0;
      // Sem histórico não há taxa a acusar: regra não casa em vez de punir o novo.
      if (base === 0) return false;
      fieldValue = ((driver.completed_deliveries || 0) / base) * 100;
      break;
    }
    case 'days_since_registration': {
      const cadastro = driver.created_at ? new Date(driver.created_at).getTime() : NaN;
      // Sem data de cadastro não há como afirmar que o motorista é novo: regra não casa.
      if (!Number.isFinite(cadastro)) return false;
      fieldValue = (Date.now() - cadastro) / 86_400_000;
      break;
    }
    case 'external_rating':
      fieldValue = driver.external_rating ?? 0;
      break;
    case 'external_total_deliveries':
      fieldValue = driver.external_total_deliveries ?? 0;
      break;
    case 'external_success_rate':
      fieldValue = driver.external_success_rate ?? 0;
      break;
    default:
      return false;
  }

  switch (operator) {
    case 'less_than':
    case '<':
      return fieldValue < value;
    case 'less_than_or_equal':
    case '<=':
      return fieldValue <= value;
    case 'greater_than':
    case '>':
      return fieldValue > value;
    case 'greater_than_or_equal':
    case '>=':
      return fieldValue >= value;
    case 'equals':
    case '=':
    case '==':
      return fieldValue === value;
    case 'not_equals':
    case '!=':
      return fieldValue !== value;
    default:
      return false;
  }
}

// ============= MAIN HANDLER =============

serve(async (req) => {
  const contractRes = contractSchemaResponse(req, "evaluate-driver");
  if (contractRes) return contractRes;
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsFor(req) });
  }

  try {
    // C-003: a function e chamada por job-worker e lalamove-webhook com
    // service_role, e pelo painel (useEvaluateDriver). Sem gate em codigo,
    // qualquer sessao autenticada — ou a chave publicavel do front — recalculava
    // o risco e bloqueava motorista.
    //
    // O chamador confiavel e reconhecido pelo Bearer da service_role. Os demais
    // precisam de papel operator+; para eles o payload deixa de mandar no
    // calculo (ver `confiaNoPayload` abaixo).
    const authHeader = req.headers.get("Authorization") ?? "";
    const bearer = authHeader.replace(/^Bearer\s+/i, "").trim();
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const chamadorConfiavel = serviceKey.length > 0 && bearer === serviceKey;
    if (!chamadorConfiavel) {
      const authCheck = await requireRole(req, ["admin", "manager", "operator"], corsFor(req));
      if (authCheck.error) return authCheck.error;
    }

    // QA-143 (A-058): a whitelist de IP e o bloqueio geografico existiam no banco
    // sem ninguem consultar. Chamada interna (job-worker/webhook) segue direto
    // porque nao tem IP de usuario; o painel passa pela guarda.
    if (!chamadorConfiavel) {
      const supabaseRede = createClient(Deno.env.get("SUPABASE_URL")!, serviceKey);
      const acesso = await checkNetworkAccess(supabaseRede, req.headers, {
        log: (msg, meta) => console.warn(msg, JSON.stringify(meta)),
      });
      if (!acesso.allowed) {
        if (acesso.ip) {
          const { error: erroLog } = await supabaseRede.from('rate_limit_logs').insert({
            ip_address: acesso.ip,
            endpoint: 'evaluate-driver',
            blocked: true,
            user_agent: req.headers.get('user-agent')?.slice(0, 512) ?? null,
            country_code: acesso.country,
          });
          if (erroLog) console.warn('[network-guard] nao registrou rate_limit_logs', erroLog.message);
        }
        return new Response(
          JSON.stringify({ error: 'NETWORK_ACCESS_DENIED', message: mensagemDeRecusa(acesso) }),
          { status: 403, headers: { ...corsFor(req), 'Content-Type': 'application/json' } },
        );
      }
    }

    const contractVersion = resolveContractVersion(req);
    trackContractUsage("evaluate-driver", contractVersion);
    const parsedBody = await parseJsonBody(req, contractVersion);
    if (!parsedBody.ok) {
      return errorResponse(parsedBody, corsFor(req));
    }

    const contract = validateContract(
      getSchema("evaluate-driver", contractVersion),
      parsedBody.value,
      contractVersion,
    );
    if (!contract.ok) {
      return errorResponse(contract, corsFor(req));
    }

    const parseResult = { data: contract.data as {
      driverId: string;
      orderId?: string | null;
      triggeredBy: 'WEBHOOK' | 'MANUAL' | 'SYSTEM';
      driverName?: string | null;
      totalDeliveries?: number | null;
      completedDeliveries?: number | null;
      failedDeliveries?: number | null;
      cancelledDeliveries?: number | null;
      avgDelayMinutes?: number | null;
      rating?: number | null;
    } };
    const { driverId, triggeredBy } = parseResult.data;
    const orderId: string | null = parseResult.data.orderId ?? null;

    logger.log(`[evaluate-driver] Starting evaluation for driver ${driverId}, order ${orderId}, triggered by ${triggeredBy}`);

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Fetch driver
    const { data: driver, error: driverError } = await supabase
      .from('drivers')
      .select('*')
      .eq('id', driverId)
      .maybeSingle();

    if (driverError) {
      logger.error('[evaluate-driver] Error fetching driver:', driverError);
      return new Response(
        JSON.stringify({ error: 'Erro ao buscar motorista', details: driverError }),
        { status: 500, headers: { ...corsFor(req), 'Content-Type': 'application/json' } }
      );
    }

    // If driver doesn't exist, create a new one
    let evaluatedDriver = driver as Driver;
    if (!driver) {
      logger.log('[evaluate-driver] Driver not found, creating new driver record');
      
      const { data: newDriver, error: createError } = await supabase
        .from('drivers')
        .insert({
          id: driverId,
          name: parseResult.data.driverName || 'Motorista Novo',
          status: 'PENDING_APPROVAL',
          vehicle_type: 'MOTORCYCLE',
          total_deliveries: 0,
          completed_deliveries: 0,
          failed_deliveries: 0,
          cancelled_deliveries: 0,
          risk_score: 5,
          rating: 5
        })
        .select()
        .single();

      if (createError) {
        logger.error('[evaluate-driver] Error creating driver:', createError);
        return new Response(
          JSON.stringify({ error: 'Erro ao criar motorista', details: createError }),
          { status: 500, headers: { ...corsFor(req), 'Content-Type': 'application/json' } }
        );
      }
      
      evaluatedDriver = newDriver as Driver;
    }

    logger.log(`[evaluate-driver] Driver: ${evaluatedDriver.name}, status: ${evaluatedDriver.status}, whitelisted: ${evaluatedDriver.whitelisted}, blacklisted: ${evaluatedDriver.blacklisted}`);

    // Check blacklist first
    if (evaluatedDriver.blacklisted || evaluatedDriver.status === 'BLACKLIST') {
      logger.log('[evaluate-driver] Driver is BLACKLISTED - auto-blocking');
      
      const result: EvaluationResult = {
        approved: false,
        requiresManualApproval: false,
        autoBlocked: true,
        riskScore: 10,
        riskLevel: 'CRITICAL',
        riskFactors: [],
        riskReasons: [evaluatedDriver.blacklist_reason || 'Motorista na BLACKLIST'],
        recommendation: 'TROCAR MOTORISTA IMEDIATAMENTE',
        actionRequired: 'CHANGE_DRIVER'
      };

      // Create alert
      const { error: blacklistAlertError } = await supabase.from('alerts').insert({
        type: 'DRIVER_BLOCKED',
        severity: 'CRITICAL',
        title: 'Motorista Bloqueado Detectado',
        message: `Motorista ${evaluatedDriver.name} está na blacklist e foi bloqueado automaticamente.`,
        driver_id: driverId,
        order_id: orderId || null,
      });

      if (blacklistAlertError) {
        logger.error('[evaluate-driver] Falha ao registrar alerta de blacklist:', blacklistAlertError);
      }

      // Save evaluation
      await saveEvaluation(supabase, driverId, orderId, triggeredBy, result, { totalDeliveries: 0, completedDeliveries: 0, failedDeliveries: 0, cancelledDeliveries: 0, successRate: 0, failureRate: 0, incidentCount: 0, avgDelayMinutes: 0 }, 0);

      return new Response(
        JSON.stringify(result),
        { status: 200, headers: { ...corsFor(req), 'Content-Type': 'application/json' } }
      );
    }

    // Check whitelist - auto approve
    if (evaluatedDriver.whitelisted || evaluatedDriver.status === 'WHITELIST') {
      logger.log('[evaluate-driver] Driver is WHITELISTED - auto-approving');
      
      const result: EvaluationResult = {
        approved: true,
        requiresManualApproval: false,
        autoBlocked: false,
        riskScore: 0,
        riskLevel: 'LOW',
        riskFactors: [],
        riskReasons: ['Motorista na WHITELIST - aprovado automaticamente'],
        recommendation: 'Motorista confiável - aprovação automática'
      };

      // Save evaluation
      await saveEvaluation(supabase, driverId, orderId, triggeredBy, result, calculateStatsFromDriver(evaluatedDriver), 0);

      return new Response(
        JSON.stringify(result),
        { status: 200, headers: { ...corsFor(req), 'Content-Type': 'application/json' } }
      );
    }

    // Fetch recent orders for this driver
    const { data: orders } = await supabase
      .from('lalamove_orders')
      .select('*')
      .eq('driver_id', driverId)
      .order('created_at', { ascending: false })
      .limit(50);

    // Fetch incidents
    const { data: incidents } = await supabase
      .from('driver_incidents')
      .select('*')
      .eq('driver_id', driverId)
      .eq('resolved', false);

    const incidentCount = (incidents || []).length;
    const hasCriticalIncidents = (incidents || []).some(
      (i: { severity: string }) => i.severity === 'CRITICAL' || i.severity === 'HIGH'
    );

    logger.log(`[evaluate-driver] Found ${(orders || []).length} orders, ${incidentCount} unresolved incidents (${hasCriticalIncidents ? 'HAS' : 'NO'} critical)`);

    // Calculate stats - prefer manual payload, then from orders if available, else from driver record
    //
    // C-003: os numeros do corpo SO valem para chamador confiavel (job-worker
    // com service_role). Para operador no painel eles eram o caminho mais curto
    // para bloquear um motorista: 100 entregas, 100 falhas e nota 1 inventadas
    // davam risco critico e disparavam o bloqueio automatico.
    let stats: DriverStats;
    const payloadEstatistico = chamadorConfiavel && parseResult.data.totalDeliveries !== undefined && parseResult.data.totalDeliveries !== null;
    if (payloadEstatistico) {
      stats = {
        totalDeliveries: parseResult.data.totalDeliveries || 0,
        completedDeliveries: parseResult.data.completedDeliveries || 0,
        failedDeliveries: parseResult.data.failedDeliveries || 0,
        cancelledDeliveries: parseResult.data.cancelledDeliveries || 0,
        successRate: parseResult.data.totalDeliveries ? ((parseResult.data.completedDeliveries || 0) / parseResult.data.totalDeliveries) * 100 : 0,
        failureRate: parseResult.data.totalDeliveries ? ((parseResult.data.failedDeliveries || 0) / parseResult.data.totalDeliveries) * 100 : 0,
        incidentCount: incidentCount,
        avgDelayMinutes: parseResult.data.avgDelayMinutes || 0
      };
    } else if (orders && orders.length > 0) {
      stats = calculateStatsFromOrders(orders);
    } else {
      stats = calculateStatsFromDriver(evaluatedDriver);
    }
    stats.incidentCount = incidentCount;

    logger.log(`[evaluate-driver] Stats: deliveries=${stats.totalDeliveries}, completed=${stats.completedDeliveries}, failed=${stats.failedDeliveries}, failureRate=${stats.failureRate.toFixed(1)}%`);

    // Fetch and apply active risk rules
    const { data: rules } = await supabase
      .from('risk_rules')
      .select('*')
      .eq('is_active', true);

    let ruleBonus = 0;
    const ruleFactors: string[] = [];

    for (const rule of (rules || [])) {
      try {
        if (evaluateCondition(evaluatedDriver, incidentCount, rule as RiskRule)) {
          ruleBonus += (rule as RiskRule).score_impact;
          ruleFactors.push(`Regra "${rule.name}": +${rule.score_impact} pontos`);
          logger.log(`[evaluate-driver] Rule "${rule.name}" matched, impact: ${rule.score_impact}`);
        }
      } catch (e) {
        logger.error(`[evaluate-driver] Error evaluating rule ${rule.name}:`, e);
      }
    }

    // Calculate risk analysis (etapa 091: soma ponderada, ver ./risk.ts).
    // A recencia sai do pedido mais recente ja buscado acima; os pedidos vem
    // ordenados por created_at desc, entao [0] e o mais novo.
    const pedidoMaisRecente = (orders && orders.length > 0)
      ? ((orders[0] as { created_at?: string | null }).created_at ?? null)
      : null;
    const riskAnalysis = calculateRiskAnalysis(
      stats,
      incidentCount,
      hasCriticalIncidents,
      (chamadorConfiavel ? parseResult.data.rating : null) ?? evaluatedDriver.rating ?? 5,
      pedidoMaisRecente,
    );

    // O valor digitado na regra e o que soma: a tela e o texto de
    // ruleFactors anunciam "+N pontos" e antes o motor aplicava metade.
    const finalScore = Math.min(10, riskAnalysis.score + ruleBonus);
    riskAnalysis.score = Math.round(finalScore * 10) / 10;

    // Mesma funcao de cortes de ./../_shared/risk.ts: ter uma copia aqui fazia o
    // bonus de regra mudar de faixa com numeros diferentes dos do calculo.
    riskAnalysis.level = riskLevelFromScore(riskAnalysis.score);

    // Add rule factors to reasons
    if (ruleFactors.length > 0) {
      riskAnalysis.reasons.push(...ruleFactors);
    }

    logger.log(`[evaluate-driver] Risk analysis: score=${riskAnalysis.score}, level=${riskAnalysis.level}, factors=${riskAnalysis.factors.length}`);

    // Make decision
    const result = makeDecision(riskAnalysis, stats);

    // Update driver record
    const { error: driverUpdateError } = await supabase
      .from('drivers')
      .update({
        risk_score: result.riskScore,
        risk_level: result.riskLevel,
        last_evaluated_at: new Date().toISOString(),
        last_active_at: new Date().toISOString(),
        success_rate: stats.successRate,
        failure_rate: stats.failureRate,
        avg_delay_minutes: stats.avgDelayMinutes
      })
      .eq('id', driverId);

    if (driverUpdateError) {
      throw new Error(`Falha ao gravar o risco no motorista: ${driverUpdateError.message}`);
    }

    // Save evaluation to database
    await saveEvaluation(supabase, driverId, orderId, triggeredBy, result, stats, incidentCount);

    // Handle actions based on decision
    if (result.autoBlocked) {
      logger.log('[evaluate-driver] AUTO-BLOCKING driver');
      
      await supabase
        .from('drivers')
        .update({ status: 'BLOCKED' })
        .eq('id', driverId);

      const { error: blockedAlertError } = await supabase.from('alerts').insert({
        type: 'DRIVER_BLOCKED',
        severity: 'CRITICAL',
        title: 'Motorista Bloqueado Automaticamente',
        message: `Motorista ${evaluatedDriver.name} foi bloqueado devido a risco crítico (score: ${result.riskScore.toFixed(1)}).`,
        driver_id: driverId,
        order_id: orderId || null,
        metadata: { riskFactors: result.riskFactors, riskReasons: result.riskReasons }
      });

      if (blockedAlertError) {
        logger.error('[evaluate-driver] Falha ao registrar alerta de bloqueio:', blockedAlertError);
      }
    } else if (result.requiresManualApproval && orderId) {
      logger.log('[evaluate-driver] Creating MANUAL APPROVAL request');
      
      const { error: queueError } = await supabase.from('driver_approval_queue').insert({
        driver_id: driverId,
        driver_name: evaluatedDriver.name,
        order_id: orderId,
        risk_score: result.riskScore,
        risk_factors: result.riskReasons,
        status: 'PENDING',
        approval_priority: result.riskLevel === 'HIGH' ? 'HIGH' : result.riskLevel === 'CRITICAL' ? 'CRITICAL' : 'MEDIUM',
        notes: result.recommendation
      });

      if (queueError) {
        logger.error('[evaluate-driver] Falha ao enfileirar aprovação manual:', queueError);
      }

      const { error: approvalAlertError } = await supabase.from('alerts').insert({
        type: 'APPROVAL_REQUIRED',
        severity: 'WARNING',
        title: 'Aprovação Manual Necessária',
        message: `Motorista ${evaluatedDriver.name} (Score: ${result.riskScore.toFixed(1)}) requer aprovação manual.`,
        driver_id: driverId,
        order_id: orderId,
        metadata: { riskFactors: result.riskFactors, riskReasons: result.riskReasons }
      });

      if (approvalAlertError) {
        logger.error('[evaluate-driver] Falha ao registrar alerta de aprovação:', approvalAlertError);
      }
    }

    logger.log(`[evaluate-driver] Evaluation complete: approved=${result.approved}, requiresManual=${result.requiresManualApproval}, blocked=${result.autoBlocked}`);

    return new Response(
      JSON.stringify(result),
      { status: 200, headers: { ...corsFor(req), 'Content-Type': 'application/json' } }
    );

  } catch (error: unknown) {
    logger.error('[evaluate-driver] Error:', error);
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      { status: 500, headers: { ...corsFor(req), 'Content-Type': 'application/json' } }
    );
  }
});

// ============= HELPER FUNCTIONS =============

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function saveEvaluation(
  supabase: ReturnType<typeof createClient<any, "public", any>>,
  driverId: string,
  orderId: string | null,
  triggeredBy: string,
  result: EvaluationResult,
  stats: DriverStats,
  incidentCount: number
): Promise<void> {
  // O erro do PostgREST vem no corpo, nao por excecao: sem conferir `error` o
  // INSERT violando CHECK passava como sucesso e a avaliacao nunca era gravada.
  try {
    const { error } = await supabase.from('driver_evaluations').insert([{
      driver_id: driverId,
      order_id: orderId || null,
      triggered_by: triggeredBy,
      approved: result.approved,
      requires_manual: result.requiresManualApproval,
      auto_blocked: result.autoBlocked,
      risk_score: result.riskScore,
      risk_level: result.riskLevel,
      risk_factors: JSON.parse(JSON.stringify(result.riskFactors)),
      risk_reasons: result.riskReasons,
      total_deliveries: stats.totalDeliveries,
      completed_deliveries: stats.completedDeliveries,
      failure_rate: stats.failureRate,
      incident_count: incidentCount,
      recommendation: result.recommendation,
      action_required: result.actionRequired || null
    }]);

    if (error) {
      logger.error('[evaluate-driver] Falha ao gravar a avaliacao:', error);
      return;
    }

    logger.log('[evaluate-driver] Evaluation saved to database');
  } catch (e) {
    logger.error('[evaluate-driver] Error saving evaluation:', e);
  }
}
