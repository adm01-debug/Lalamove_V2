import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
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
import { cabecalhosDeRepasse } from "./forward.ts";

// This is a lightweight proxy that forwards Lalamove webhook calls
// to the main lalamove-webhook edge function.
// It exists because the Lalamove API URL validator rejects long Supabase URLs.

const SUPABASE_URL = Deno.env.get('SUPABASE_URL');

serve(async (req) => {
  const contractRes = contractSchemaResponse(req, "llm-wh");
  if (contractRes) return contractRes;
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsFor(req) });
  }
  try {
    if (!SUPABASE_URL) {
      console.error('[Webhook Proxy] Missing SUPABASE_URL');
      return jsonResponse({ error: 'Server configuration error' }, 500, { ...corsFor(req), 'Content-Type': 'application/json' }, resolveContractVersion(req));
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
    
    const forwardHeaders = cabecalhosDeRepasse(req.headers);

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
