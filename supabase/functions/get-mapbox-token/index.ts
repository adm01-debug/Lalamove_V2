import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import {
  errorResponse,
  parseJsonBody,
  resolveContractVersion,
  validateContract,
} from "../_shared/contract.ts";
import { getSchema } from "../_shared/schemas.ts";
import { trackContractUsage } from "../_shared/telemetry.ts";
import { requireRole } from "../_shared/auth.ts";

// Etapa 047: o token de mapa e a credencial da empresa. Sem papel, qualquer
// pessoa com a chave publicavel do site (que vai no bundle) levava o segredo.
// admin/manager/operator = quem abre o mapa operacional no painel
// (src/components/map/LiveMap.tsx -> useMapboxToken).
// Item 858: /live-map, /heatmap e o mapa do dashboard sao liberados para
// viewer em App.tsx. Sem viewer aqui o token era negado e a tela abria vazia.
const MAP_ROLES = ["admin", "manager", "operator", "viewer"];

import { corsFor } from "../_shared/cors.ts";
import { checkPublicMapboxToken } from "./token-guard.ts";
import { contractSchemaResponse } from "../_shared/describe.ts";

serve(async (req) => {
  const contractRes = contractSchemaResponse(req, "get-mapbox-token");
  if (contractRes) return contractRes;
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsFor(req) });
  }

  try {
    const mapboxToken = Deno.env.get('MAPBOX_ACCESS_TOKEN');
    // Contrato de entrada (formato Ãºnico de erro 422 + versÃ£o v1/v2):
    // supabase/functions/_shared/contract.ts e _shared/schemas.ts.
    const contractVersion = resolveContractVersion(req);
    trackContractUsage("get-mapbox-token", contractVersion);
    const parsedBody = await parseJsonBody(req, contractVersion);
    if (!parsedBody.ok) return errorResponse(parsedBody, corsFor(req));
    const contract = validateContract(
      getSchema("get-mapbox-token", contractVersion),
      parsedBody.value,
      contractVersion,
    );
    if (!contract.ok) return errorResponse(contract, corsFor(req));
    const healthCheck =
      (parsedBody.value as { healthCheck?: boolean } | null)?.healthCheck === true;

    // Health check do painel (src/hooks/healthChecks.ts:49) so quer saber se a
    // edge responde. Antes ele recebia o token inteiro: o segredo circulava a
    // cada ciclo de monitoramento nos logs de rede do navegador.
    if (!healthCheck) {
      const { error } = await requireRole(req, MAP_ROLES, corsFor(req));
      if (error) return error;
    }

    if (healthCheck) {
      return new Response(
        JSON.stringify({ ok: true }),
        { status: 200, headers: { ...corsFor(req), 'Content-Type': 'application/json' } }
      );
    }

    // MB-002/MB-088: o secret tem de ser o token publicavel (`pk.`). Se alguem
    // cadastrar o token secreto aqui, ele iria para o navegador — recusar e o
    // unico comportamento seguro.
    const tokenCheck = checkPublicMapboxToken(mapboxToken);
    if (!tokenCheck.ok) {
      console.error(
        tokenCheck.reason === 'missing'
          ? 'MAPBOX_ACCESS_TOKEN not configured'
          : 'MAPBOX_ACCESS_TOKEN is not a public (pk.) token — refusing to expose it',
      );
      return new Response(
        JSON.stringify({
          error: tokenCheck.reason === 'missing'
            ? 'Mapbox token not configured'
            : 'Mapbox token is not public',
        }),
        {
          status: 500,
          headers: { ...corsFor(req), 'Content-Type': 'application/json' }
        }
      );
    }

    console.log('Mapbox token retrieved successfully');

    return new Response(
      JSON.stringify({ token: mapboxToken }),
      {
        status: 200,
        headers: { ...corsFor(req), 'Content-Type': 'application/json' }
      }
    );
  } catch (error) {
    console.error('Error fetching Mapbox token:', error);
    return new Response(
      JSON.stringify({ error: 'Internal server error occurred' }),
      {
        status: 500,
        headers: { ...corsFor(req), 'Content-Type': 'application/json' }
      }
    );
  }
});