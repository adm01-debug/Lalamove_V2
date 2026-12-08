// ============================================================================
// web-vitals - recebe o beacon de LCP/INP/CLS/FCP/TTFB do navegador em producao
// e grava em `public.web_vitals` (etapa 100).
//
// O chamador e `src/utils/webVitals.ts`, que so reporta quando
// `import.meta.env.PROD` - em desenvolvimento nada chega aqui.
//
// Publica por natureza: o navegador manda `navigator.sendBeacon` sem JWT, igual
// ao `telemetry-csp-report`. O que protege a tabela:
//  - corpo limitado a 4 KB (413 acima);
//  - limite de 60 envios por IP por minuto (429 acima disso);
//  - payload validado pelo contrato `web-vitals` (422 unico, versao v1/v2);
//  - apenas a service_role escreve (o cliente nao tem policy de INSERT);
//  - falha de escrita responde 202 e nao 500: o usuario nao deve ver erro por
//    causa de telemetria.
// ============================================================================

import { createClient } from "npm:@supabase/supabase-js@2";
import { corsFor } from "../_shared/cors.ts";
import {
  errorResponse,
  jsonResponse,
  parseJsonText,
  resolveContractVersion,
  validateContract,
} from "../_shared/contract.ts";
import { getSchema } from "../_shared/schemas.ts";
import { clientIp } from "../login-guard/request.ts";
import {
  criarLimitador,
  JANELA_LIMITE_MS,
  LIMITE_POR_IP,
  linhaDaMetrica,
  MAX_BODY_BYTES,
  type MetricaVital,
} from "./payload.ts";

const aceitarEnvio = criarLimitador(LIMITE_POR_IP, JANELA_LIMITE_MS);

Deno.serve(async (req: Request): Promise<Response> => {
  const version = resolveContractVersion(req);
  const headers = corsFor(req);

  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (req.method !== "POST") {
    return jsonResponse(
      { error: { code: "method_not_allowed", message: "Use POST." } },
      405,
      headers,
      version,
    );
  }

  const ip = clientIp(req.headers) || "desconhecido";
  if (!aceitarEnvio(ip)) return new Response(null, { status: 429, headers });

  const declarado = Number(req.headers.get("content-length") ?? "0");
  if (Number.isFinite(declarado) && declarado > MAX_BODY_BYTES) {
    return new Response(null, { status: 413, headers });
  }

  const corpo = await req.text();
  if (corpo.length > MAX_BODY_BYTES) return new Response(null, { status: 413, headers });

  const parseado = parseJsonText(corpo, version);
  if (!parseado.ok) return errorResponse(parseado, headers);

  const validacao = validateContract(
    getSchema("web-vitals", version),
    parseado.value,
    version,
  );
  if (!validacao.ok) return errorResponse(validacao, headers);

  const linha = linhaDaMetrica(validacao.data as MetricaVital);

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );

  const { error } = await supabase.from("web_vitals").insert(linha);
  if (error) {
    console.error(`[web_vitals] insert falhou: ${error.code ?? "?"} ${error.message}`);
    return jsonResponse({ ok: false }, 202, headers, version);
  }

  return jsonResponse({ ok: true }, 202, headers, version);
});
