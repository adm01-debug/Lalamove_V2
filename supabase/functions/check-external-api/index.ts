// Edge Function: check-external-api
// Objetivo: Verificar health de APIs externas de forma segura
// Evita expor API keys no frontend

import { corsHeaders } from '../_shared/cors.ts';
import {
  jsonResponse,
  resolveContractVersion,
  parseJsonBody,
  validateContract,
  errorResponse,
} from '../_shared/contract.ts';
import { getSchema } from '../_shared/schemas.ts';
import { classifyLalamoveStatus } from './classify.ts';
import { comCache } from './cache.ts';
import { classificarEspelhos, type ResultadoEspelho } from './espelhos.ts';
import { trackContractUsage } from "../_shared/telemetry.ts";
import { requireRole } from '../_shared/auth.ts';
import { MapboxProvider } from '../geo-gateway/providers/mapbox.ts';
import { GoogleProvider } from '../geo-gateway/providers/google.ts';
import { GeoProviderError } from '../geo-gateway/providers/types.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.89.0';
import { contractSchemaResponse } from "../_shared/describe.ts";

Deno.serve(async (req) => {
  const contractRes = contractSchemaResponse(req, "check-external-api");
  if (contractRes) return contractRes;
  // Handle CORS
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const version = resolveContractVersion(req);
    trackContractUsage("check-external-api", version);
    const parsedBody = await parseJsonBody(req, version);
    if (!parsedBody.ok) {
      return errorResponse(parsedBody, corsHeaders);
    }

    const validation = validateContract(
      getSchema('check-external-api', version),
      parsedBody.value,
      version,
    );
    if (!validation.ok) {
      return errorResponse(validation, corsHeaders);
    }

    const { service } = validation.data as { service: string };

    // M-006: o endpoint nao tinha autorizacao nenhuma alem do JWT do projeto (a chave
    // publicavel serve), e cada chamada gasta credencial paga — geocodificacao real na
    // Mapbox/Google, ping autenticado na Lalamove, contagem nos espelhos Singu e health na
    // Evolution. Fora do geo-gateway, esse gasto nao entra em geo_usage nem respeita
    // geo_budget. Os probes geo (manager) revelam se a credencial esta valida e alimentam
    // /settings/maps (requiredRole="manager"); os pings de integracao (operator) alimentam
    // o painel de status da operacao (src/hooks/healthChecks.ts).
    const requiredRoles = service === 'mapbox' || service === 'google'
      ? ['admin', 'manager']
      : ['admin', 'manager', 'operator'];
    const authGate = await requireRole(req, requiredRoles, corsHeaders);
    if (authGate.error) return authGate.error;

    let status = 'unknown';
    let message = '';
    let latency = 0;
    let details: Record<string, unknown> | undefined;
    let geoProbeSku: string | undefined;

    const startTime = Date.now();

    switch (service) {
      case 'lalamove':
        ({ status, message } = await checkLalamove());
        break;

      case 'cadastros-externos':
        ({ status, message } = await checkCadastrosExternos());
        break;

      // Nome legado: builds antigos do front ainda pedem 'bitrix24'; responde a
      // sonda dos espelhos do Singu, sem tocar em nada do Bitrix24.
      case 'bitrix24':
        ({ status, message } = await checkCadastrosExternos());
        break;

      case 'evolution':
        ({ status, message } = await checkEvolution());
        break;

      case 'mapbox': {
        const probe = await probeGeoProvider('mapbox');
        ({ status, message } = probe);
        details = probe.details;
        geoProbeSku = probe.details.sku;
        break;
      }

      case 'google': {
        const probe = await probeGeoProvider('google');
        ({ status, message } = probe);
        details = probe.details;
        geoProbeSku = probe.details.sku;
        break;
      }

      default:
        throw new Error(`Unknown service: ${service}`);
    }

    latency = Date.now() - startTime;

    // M-006: o probe geo continua fora do geo-gateway (o cache por conteudo devolveria
    // HIT e o health passaria com o provedor fora do ar), entao o consumo e medido aqui
    // com a mesma RPC do gateway — geo_usage_increment respeita a cota gratis do mes e
    // recalcula custo, e o gasto passa a aparecer no painel de geo.
    if (geoProbeSku && details) {
      const count = Number(details.count ?? 1);
      const db = createClient(
        Deno.env.get('SUPABASE_URL')!,
        Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
        { auth: { persistSession: false, autoRefreshToken: false } },
      );
      try {
        await db.rpc('geo_usage_increment', {
          p_provider: service,
          p_function: 'geocode',
          p_sku: geoProbeSku,
          p_count: count,
        });
      } catch (e) {
        // Best-effort, igual ao gateway: a medicao nao pode derrubar o health check.
        console.error('[CHECK-API] geo_usage_increment falhou', e);
      }
    }

    return jsonResponse({
      status,
      message,
      latency,
      service,
      ...(details ? { details } : {}),
      timestamp: new Date().toISOString(),
    }, 200, { ...corsHeaders, 'Content-Type': 'application/json' }, resolveContractVersion(req));
  } catch (error) {
    console.error('[CHECK-API] Error:', error);
    return jsonResponse({
      status: 'down',
      message: 'An internal error occurred during health check',
      service: 'unknown',
    }, 500, { ...corsHeaders, 'Content-Type': 'application/json' }, resolveContractVersion(req));
  }
});

// ============================================================================
// CHECK FUNCTIONS
// ============================================================================

async function checkLalamove(): Promise<{ status: string; message: string }> {
  try {
    const SUPABASE_URL = Deno.env.get('SUPABASE_URL');
    const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!SUPABASE_URL || !SERVICE_KEY) {
      return { status: 'unknown', message: 'Edge lalamove-api nao alcancavel' };
    }

    // M-037: a sonda era GET /v3/ping com `Bearer <key>`. Nenhum dos dois existe no
    // contrato v3 ? nao há /v3/ping e a autenticação é `hmac key:ts:assinatura`.
    // Resultado: 4xx permanente, então o painel mostrava "degraded" com a Lalamove no ar.
    // Aqui a sonda é a edge `lalamove-api` com action `cities` (a mesma que o gateway usa
    // para `status`/`test`): a assinatura HMAC continua existindo só lá.
    // `/v3/cities` tem teto de 300 req/janela: 5 min de cache mantem o painel util
    // (ele atualiza a cada 30s) sem competir com a quota das cotacoes.
    const response = await comCache('lalamove:cities', 5 * 60_000, () =>
      fetch(`${SUPABASE_URL}/functions/v1/lalamove-api`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${SERVICE_KEY}`,
          apikey: SERVICE_KEY,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ action: 'cities' }),
        signal: AbortSignal.timeout(5000),
      }),
    );

    return classifyLalamoveStatus(response.status);
  } catch (error) {
    return {
      status: 'down',
      message: error instanceof Error ? error.message : 'Connection failed',
    };
  }
}

// Espelhos do Singu no proprio banco (ver `external-companies` e a migration
// `20261214090000_espelho_cadastros_singu.sql`). Substitui o ping no webhook do
// Bitrix24 no painel de saude: diz se a sincronizacao dos cadastros esta viva.
async function checkCadastrosExternos(): Promise<{ status: string; message: string }> {
  try {
    const db = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
      { auth: { persistSession: false, autoRefreshToken: false } },
    );
    // Nomes de tabela literais para a matriz edge x tabela rastrear as leituras.
    const consultas: Array<{ nome: string; contar: () => PromiseLike<{ count: number | null; error: { message: string } | null }> }> = [
      { nome: 'empresas', contar: () => db.from('ext_empresas').select('*', { count: 'exact', head: true }) },
      { nome: 'contatos', contar: () => db.from('ext_contatos').select('*', { count: 'exact', head: true }) },
      { nome: 'colaboradores', contar: () => db.from('vw_colaboradores').select('*', { count: 'exact', head: true }) },
    ];
    const resultados: ResultadoEspelho[] = await Promise.all(
      consultas.map(async ({ nome, contar }) => {
        const { count, error } = await contar();
        return { nome, count: count ?? 0, erro: error ? error.message : null };
      }),
    );
    return classificarEspelhos(resultados);
  } catch (error) {
    return {
      status: 'down',
      message: error instanceof Error ? error.message : 'Connection failed',
    };
  }
}

async function checkEvolution(): Promise<{ status: string; message: string }> {
  try {
    const EVOLUTION_URL = Deno.env.get('EVOLUTION_API_URL');
    const EVOLUTION_API_KEY = Deno.env.get('EVOLUTION_API_KEY');

    if (!EVOLUTION_URL || !EVOLUTION_API_KEY) {
      return {
        status: 'unknown',
        message: 'API not configured',
      };
    }

    // Health endpoint
    const response = await fetch(`${EVOLUTION_URL}/health`, {
      method: 'GET',
      headers: {
        apikey: EVOLUTION_API_KEY,
      },
      signal: AbortSignal.timeout(5000),
    });

    if (response.ok) {
      return {
        status: 'ok',
        message: 'API responding',
      };
    } else {
      return {
        status: 'degraded',
        message: `API returned ${response.status}`,
      };
    }
  } catch (error) {
    return {
      status: 'down',
      message: error instanceof Error ? error.message : 'Connection failed',
    };
  }
}

// ── Health por provedor geo (etapa 67 do plano Mapbox) ──────────────────────
// Geocoda um endereço fixo e devolve latência, SKU e o saldo de rate limit do
// provedor. Mapbox vai com `permanent=false`, então a chamada não é gravada
// (não é cobrada como permanente nem entra no cache do provedor).
//
// Etapa 044 (M-006): o probe usava `fetch` cru numa URL montada aqui, por fora do
// geo-gateway — logo fora do orçamento (geo_budget) e sem registrar consumo em
// `geo_usage`, então esse gasto nunca aparecia no painel nem disparava
// GEO_BUDGET_WARNING. Para medir o custo sem depender de cache, a consulta usa um
// endereço que nunca casa com o health (o cache do gateway é HIT por conteúdo: um
// probe com o MESMO endereço devolveria a resposta cacheada e passaria mesmo com o
// provedor fora do ar, o que anularia o teste). Como só `geocode`/`reverse` passam
// por `callGeocode`/`call`, o SKU é sempre o de geocoding (temporary ou permanent).

const HEALTH_ADDRESS = 'Avenida Paulista 1578, São Paulo';

interface GeoProbe {
  status: string;
  message: string;
  details: {
    provider: string;
    sku: string;
    address: string;
    http_status: number;
    latency_ms: number;
    rate_limit_remaining: number | null;
    rate_limit_interval: number | null;
    /** quantas requisições pagas o probe consumiu (1 quando o provedor respondeu) */
    count?: number;
  };
}

const HEALTH_PROVIDERS = {
  mapbox: () => new MapboxProvider({
    token: Deno.env.get('MAPBOX_SERVER_TOKEN') ?? Deno.env.get('MAPBOX_ACCESS_TOKEN') ?? '',
  }),
  google: () => new GoogleProvider({
    key: Deno.env.get('GOOGLE_MAPS_SERVER_KEY') ?? '',
  }),
};

async function probeGeoProvider(provider: 'mapbox' | 'google'): Promise<GeoProbe> {
  const missing = provider === 'mapbox'
    ? !(Deno.env.get('MAPBOX_SERVER_TOKEN') ?? Deno.env.get('MAPBOX_ACCESS_TOKEN'))
    : !Deno.env.get('GOOGLE_MAPS_SERVER_KEY');
  if (missing) {
    const sku = provider === 'mapbox' ? 'geocoding_temporary' : 'geocoding';
    const envVar = provider === 'mapbox' ? 'MAPBOX_SERVER_TOKEN' : 'GOOGLE_MAPS_SERVER_KEY';
    return {
      status: 'unknown',
      message: `${envVar} não configurado`,
      details: emptyProbe(provider, sku),
    };
  }

  const address = `${HEALTH_ADDRESS} (health ${Date.now()})`;
  const instance = HEALTH_PROVIDERS[provider]();
  const started = Date.now();
  try {
    const result = await instance.geocode({ address, limit: 1, persist: false });
    const latency = Date.now() - started;
    const found = result.data.length;
    return {
      status: 'ok',
      message: `Geocoding respondeu em ${latency} ms (${found} resultado(s))`,
      details: {
        provider,
        sku: result.sku,
        address,
        http_status: 200,
        latency_ms: latency,
        rate_limit_remaining: null,
        rate_limit_interval: null,
        count: 1,
      },
    };
  } catch (error) {
    const latency = Date.now() - started;
    const details = emptyProbe(provider, provider === 'mapbox' ? 'geocoding_temporary' : 'geocoding');
    details.address = address;
    details.latency_ms = latency;
    if (!(error instanceof GeoProviderError)) {
      return { status: 'down', message: error instanceof Error ? error.message : 'Connection failed', details };
    }
    details.http_status = error.status;
    // 4xx do provedor tambem e requisicao cobrada; 429 e limite local/do provedor, nao cobra.
    details.count = error.code === 'GEO_RATE_LIMITED' ? 0 : 1;
    // 401/403 e chave recusada pelo Google chegam como GEO_NOT_CONFIGURED: o valor
    // diagnostico do health é justamente distinguir credencial quebrada de provedor fora.
    if (error.code === 'GEO_NOT_CONFIGURED') {
      return { status: 'down', message: 'Credencial recusada pelo provedor', details };
    }
    if (error.code === 'GEO_RATE_LIMITED') {
      return { status: 'degraded', message: 'Provedor respondeu 429 (rate limit)', details };
    }
    if (error.code === 'GEO_NOT_FOUND') {
      return { status: 'ok', message: `Geocoding respondeu em ${latency} ms (0 resultado(s))`, details: { ...details, http_status: 200 } };
    }
    return {
      status: error.status >= 500 ? 'degraded' : 'down',
      message: `Provedor respondeu ${error.status}: ${error.message}`,
      details,
    };
  }
}

function emptyProbe(provider: string, sku: string): GeoProbe['details'] {
  return {
    provider,
    sku,
    address: HEALTH_ADDRESS,
    http_status: 0,
    latency_ms: 0,
    rate_limit_remaining: null,
    rate_limit_interval: null,
  };
}

