import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.89.0";
import {
  resolveContractVersion,
  parseJsonBody,
  validateContract,
  errorResponse,
  jsonResponse,
  buildErrorBody,
  errorCodeForStatus,
} from "../_shared/contract.ts";
import { getSchema } from "../_shared/schemas.ts";
import { trackContractUsage } from "../_shared/telemetry.ts";

import { requireManagerOrServiceRole } from "./gate.ts";

import { corsFor } from "../_shared/cors.ts";
import { TIMEOUT_LONGO_MS } from "../_shared/httpTimeout.ts";
import { contractSchemaResponse } from "../_shared/describe.ts";
import { STATUS_IN_PROGRESS } from "../_shared/order-status-vocabulary.ts";

// Etapa 35: o 200 também leva `x-contract-version`.
const json = (req: Request, body: unknown, status = 200) =>
  jsonResponse(
    body,
    status,
    { ...corsFor(req), 'Content-Type': 'application/json' },
    resolveContractVersion(req),
  );

/**
 * Toda falha sai no envelope unico do contrato (code/message/fields), igual ao
 * 422 da validacao: antes cada status daqui saia como `{ error: "texto" }`.
 */
const erro = (req: Request, message: string, status: number) =>
  json(
    req,
    buildErrorBody(errorCodeForStatus(status), message, [], resolveContractVersion(req)),
    status,
  );

serve(async (req) => {
  const contractRes = contractSchemaResponse(req, "route-analyzer");
  if (contractRes) return contractRes;
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsFor(req) });
  }

  try {
    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    const SUPABASE_URL = Deno.env.get('SUPABASE_URL');
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

    if (!LOVABLE_API_KEY) {
      throw new Error('LOVABLE_API_KEY is not configured');
    }

    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
      throw new Error('SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY is not configured');
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // Analise de rota/desempenho e informacao de gestao: so admin/manager. Ver gate.ts.
    const gate = await requireManagerOrServiceRole(req, supabase as unknown as Parameters<typeof requireManagerOrServiceRole>[1]);
    if (!gate.ok) return erro(req, gate.error, gate.status);

    const version = resolveContractVersion(req);
    trackContractUsage("route-analyzer", version);
    const parsedBody = await parseJsonBody(req, version);
    if (!parsedBody.ok) {
      return errorResponse(parsedBody, corsFor(req));
    }

    const validation = validateContract(
      getSchema("route-analyzer", version),
      parsedBody.value,
      version,
    );
    if (!validation.ok) {
      return errorResponse(validation, corsFor(req));
    }

    // C-011: a checagem de papel ja aconteceu acima (requireManagerOrServiceRole).
    // Nao reintroduzir requireRole aqui: a lista anterior aceitava "operator",
    // contradizendo gate.ts e a UI do chatbot — so admin/manager pode gastar IA.

    const { action, message, orderId } = validation.data as {
      action: "analyze-routes" | "analyze-order" | "analyze-drivers" | "analyze-alerts";
      message?: string;
      orderId?: string;
    };

    let contextData = '';

    // Fetch relevant data based on action
    if (action === 'analyze-routes') {
      // Get active orders with tracking data
      const { data: orders, error: ordersError } = await supabase
        .from('lalamove_orders')
        .select(`
          id, lalamove_id, status, created_at, updated_at,
          pickup_address, delivery_address, total_cost, currency,
          drivers:driver_id (name, vehicle_type, rating, risk_score),
          active_tracking (current_latitude, current_longitude, eta_minutes, speed, is_on_route)
        `)
        .in('status', [...STATUS_IN_PROGRESS])
        .limit(20);

      if (ordersError) {
        console.error('Error fetching orders:', ordersError);
      } else {
        contextData = `Active Orders Data:\n${JSON.stringify(orders, null, 2)}`;
      }
    } else if (action === 'analyze-order' && orderId) {
      // Get specific order details
      const { data: order, error: orderError } = await supabase
        .from('lalamove_orders')
        .select(`
          id, lalamove_id, status, created_at, updated_at,
          pickup_address, delivery_address, total_cost, distance_meters, service_type,
          drivers:driver_id (name, vehicle_type, rating, risk_score, completed_deliveries),
          active_tracking (current_latitude, current_longitude, eta_minutes, speed, is_on_route, is_stopped, stopped_since),
          lalamove_stops (address, stop_index, arrived_at, completed_at),
          lalamove_status_history (status, created_at, change_reason)
        `)
        .eq('id', orderId)
        .single();

      if (orderError) {
        console.error('Error fetching order:', orderError);
      } else {
        contextData = `Order Details:\n${JSON.stringify(order, null, 2)}`;
      }
    } else if (action === 'analyze-drivers') {
      // Get driver performance data
      const { data: drivers, error: driversError } = await supabase
        .from('drivers')
        .select(`
          id, name, vehicle_type, rating, risk_score, status,
          completed_deliveries, total_deliveries, created_at,
          driver_incidents (type, severity, created_at)
        `)
        .order('risk_score', { ascending: false })
        .limit(20);

      if (driversError) {
        console.error('Error fetching drivers:', driversError);
      } else {
        contextData = `Driver Performance Data:\n${JSON.stringify(drivers, null, 2)}`;
      }
    } else if (action === 'analyze-alerts') {
      // Get recent alerts
      const { data: alerts, error: alertsError } = await supabase
        .from('alerts')
        .select(`
          id, type, severity, title, message, is_read, is_dismissed, created_at,
          drivers:driver_id (name),
          lalamove_orders:order_id (lalamove_id)
        `)
        .eq('is_dismissed', false)
        .order('created_at', { ascending: false })
        .limit(20);

      if (alertsError) {
        console.error('Error fetching alerts:', alertsError);
      } else {
        contextData = `Recent Alerts:\n${JSON.stringify(alerts, null, 2)}`;
      }
    }

    const systemPrompt = `You are an AI logistics analyst specialized in delivery route optimization for Lalamove deliveries. Your role is to:

1. Analyze delivery routes and identify inefficiencies
2. Detect potential delays and suggest preventive actions
3. Evaluate driver performance and risk factors
4. Provide actionable recommendations for route optimization
5. Alert about anomalies like route deviations or unusual stops

When analyzing data, consider:
- Traffic patterns and estimated delivery times
- Driver behavior (speed, stops, route adherence)
- Risk scores and incident history
- Geographic clustering for batch deliveries
- Weather and time-of-day factors

Always provide:
- Clear, concise insights
- Specific recommendations with expected impact
- Risk assessments with severity levels
- Priority actions when multiple issues exist

Respond in a professional but approachable tone. Use bullet points and structured formatting when presenting multiple findings.

Current context data:
${contextData}`;

    const messages = [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: message || 'Analyze the current delivery routes and provide optimization suggestions.' }
    ];

    console.log('Sending request to Lovable AI...');

    const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      // Etapa 183: inferencia de IA demora; prazo longo, mas com prazo.
      signal: AbortSignal.timeout(TIMEOUT_LONGO_MS),
      headers: {
        'Authorization': `Bearer ${LOVABLE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        messages,
        stream: false,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('AI Gateway error:', response.status, errorText);
      
      if (response.status === 429) {
        return erro(req, 'Rate limit exceeded. Please try again in a moment.', 429);
      }
      
      if (response.status === 402) {
        return erro(req, 'AI credits exhausted. Please add more credits to continue.', 402);
      }
      
      throw new Error(`AI Gateway error: ${response.status}`);
    }

    const data = await response.json();
    const aiResponse = data.choices?.[0]?.message?.content;

    // Sem este cheque a tela mostrava analise vazia como se fosse sucesso.
    if (typeof aiResponse !== 'string' || aiResponse.trim().length === 0) {
      console.error('AI Gateway respondeu sem conteudo', JSON.stringify(data).slice(0, 300));
      return erro(req, 'AI returned an empty response', 502);
    }

    console.log('AI response received successfully');

    return json(req, { response: aiResponse, action, timestamp: new Date().toISOString() }, 200);

  } catch (error) {
    console.error('Error in route-analyzer:', error);
    return erro(req, 'An internal error occurred during analysis', 500);
  }
});
