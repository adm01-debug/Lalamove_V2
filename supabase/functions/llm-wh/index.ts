import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import {
  errorResponse,
  parseJsonText,
  resolveContractVersion,
  jsonResponse,
  validateContract,
} from "../_shared/contract.ts";
import { getSchema } from "../_shared/schemas.ts";
import { corsFor } from "../_shared/cors.ts";
import { TIMEOUT_MEDIO_MS } from "../_shared/httpTimeout.ts";
import { trackContractUsage } from "../_shared/telemetry.ts";
import { contractSchemaResponse } from "../_shared/describe.ts";

// This is a lightweight proxy that forwards Lalamove webhook calls
// to the main lalamove-webhook edge function.
// It exists because the Lalamove API URL validator rejects long Supabase URLs.

const SUPABASE_URL = Deno.env.get('SUPABASE_URL');
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

serve(async (req) => {
  const contractRes = contractSchemaResponse(req, "llm-wh");
  if (contractRes) return contractRes;
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsFor(req) });
  }
  try {
    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
      console.error('[Webhook Proxy] Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
      return new Response(
        JSON.stringify({ error: 'Server configuration error' }),
        { status: 500, headers: { ...corsFor(req), 'Content-Type': 'application/json' } }
      );
    }

    // Read raw body to forward — o HMAC do webhook é calculado sobre estes
    // bytes, então o contrato valida uma CÓPIA já lida (parseJsonText) em vez
    // de reconsumir o stream; o corpo repassado continua idêntico ao original.
    const rawBody = await req.text();

    const contractVersion = resolveContractVersion(req);
    trackContractUsage("llm-wh", contractVersion);
    const parsedBody = parseJsonText(rawBody, contractVersion);
    if (!parsedBody.ok) return errorResponse(parsedBody, corsFor(req));
    const contract = validateContract(
      getSchema("llm-wh", contractVersion),
      parsedBody.value,
      contractVersion,
    );
    if (!contract.ok) return errorResponse(contract, corsFor(req));
    
    // Forward all relevant headers
    const forwardHeaders: Record<string, string> = {
      'Content-Type': req.headers.get('content-type') || 'application/json',
      'Authorization': `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
    };

    // Forward Lalamove signature header
    const sig = req.headers.get('x-lalamove-signature');
    if (sig) {
      forwardHeaders['x-lalamove-signature'] = sig;
    }

    // Forward client IP
    const clientIp = req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || '';
    if (clientIp) {
      forwardHeaders['x-forwarded-for'] = clientIp;
    }

    // Etapa 048: a assinatura v3 inclui o caminho da URL registrada na Lalamove.
    // Se a URL cadastrada for este proxy, a assinatura foi calculada com
    // /functions/v1/llm-wh, que o lalamove-webhook nao tem como adivinhar.
    forwardHeaders['x-original-path'] = new URL(req.url).pathname;

    console.log(`[Webhook Proxy] Forwarding ${req.method} to lalamove-webhook`);

    const response = await fetch(
      `${SUPABASE_URL}/functions/v1/lalamove-webhook`,
      {
        method: req.method,
        headers: forwardHeaders,
        body: rawBody || undefined,
        // Sem prazo, um lalamove-webhook que aceita a conexao e trava pendura o
        // proxy ate o limite de parede da plataforma (etapa 183).
        signal: AbortSignal.timeout(TIMEOUT_MEDIO_MS),
      }
    );

    const responseBody = await response.text();
    console.log(`[Webhook Proxy] Response: ${response.status}`);

    return new Response(responseBody, {
      status: response.status,
      headers: {
        ...corsFor(req),
        'Content-Type': 'application/json',
      },
    });
  } catch (error) {
    console.error('[Webhook Proxy] Error:', error);
    // Etapa 36: o detalhe interno não sai na resposta.
    return jsonResponse(
      { error: 'Proxy error' },
      500,
      { ...corsFor(req), 'Content-Type': 'application/json' },
      resolveContractVersion(req),
    );
  }
});
