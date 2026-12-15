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
import { resolverDominioBitrix24, urlPortalBitrix24 } from "../_shared/bitrix24-domain.ts";
import { renovarTokenBitrix24, tokenExpirado } from "../_shared/bitrix24-token.ts";
import { assinarState } from "../_shared/bitrix24-oauth-state.ts";

import { bitrixStageFor } from "../_shared/order-status-vocabulary.ts";
import { corsFor } from "../_shared/cors.ts";
import { TIMEOUT_MEDIO_MS } from "../_shared/httpTimeout.ts";
import { contractSchemaResponse } from "../_shared/describe.ts";

interface BitrixTokens {
  access_token: string;
  refresh_token: string;
  expires_at: string;
  domain: string;
}

serve(async (req) => {
  const contractRes = contractSchemaResponse(req, "bitrix24-sync");
  if (contractRes) return contractRes;
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsFor(req) });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Contrato de entrada (422 no formato único + versão v1/v2). `action`,
    // `code` e `domain` também são aceitos pela query porque o redirect do
    // OAuth do Bitrix24 chega como GET `?action=oauth_callback&code=...`.
    const contractVersion = resolveContractVersion(req);
    trackContractUsage("bitrix24-sync", contractVersion);
    const parsedBody = await parseJsonBody(req, contractVersion);
    if (!parsedBody.ok) return errorResponse(parsedBody, corsFor(req));

    const requestUrl = new URL(req.url);
    const bodyRecord = (parsedBody.value ?? {}) as Record<string, unknown>;
    const contractInput: Record<string, unknown> = { ...bodyRecord };
    if (typeof contractInput.action !== "string") {
      const queryAction = requestUrl.searchParams.get("action");
      if (queryAction) contractInput.action = queryAction;
    }
    if (contractInput.action === "oauth_callback") {
      contractInput.code = contractInput.code ?? requestUrl.searchParams.get("code") ?? undefined;
      contractInput.domain = contractInput.domain ?? requestUrl.searchParams.get("domain") ?? undefined;
    }

    const contract = validateContract(
      getSchema("bitrix24-sync", contractVersion),
      contractInput,
      contractVersion,
    );
    if (!contract.ok) return errorResponse(contract, corsFor(req));

    const { action, ...params } = contract.data as { action: string } & Record<string, unknown>;

    switch (action) {
      case "get_auth_url": {
        const clientId = Deno.env.get("BITRIX24_CLIENT_ID");
        // O dominio nunca vem da requisicao: so do secret ou do que ja esta gravado.
        const dominio = resolverDominioBitrix24(Deno.env, null);
        if (!dominio.ok) {
          return jsonResponse(
            buildErrorBody(
              ERROR_CODES.INVALID_REQUEST,
              dominio.motivo,
              [],
              resolveContractVersion(req),
            ),
            400,
            { ...corsFor(req), "Content-Type": "application/json" },
            resolveContractVersion(req),
          );
        }
        const domain = dominio.domain;

        if (!clientId) {
          return jsonResponse(
            buildErrorBody(
              ERROR_CODES.INVALID_REQUEST,
              "BITRIX24_CLIENT_ID not configured",
              [],
              resolveContractVersion(req),
            ),
            400,
            { ...corsFor(req), "Content-Type": "application/json" },
            resolveContractVersion(req),
          );
        }

        // Etapa 280 (M-142): o retorno do OAuth chega como GET de navegador, SEM
        // header Authorization — em `bitrix24-sync` (verify_jwt = true) o gateway
        // respondia 401 antes do codigo. O redirect agora vai para a edge
        // publica `bitrix24-oauth-callback`, que so aceita `state` assinado.
        const redirectUri = `${supabaseUrl}/functions/v1/bitrix24-oauth-callback`;
        const state = await assinarState(
          Deno.env.get("BITRIX24_OAUTH_STATE_SECRET") ?? supabaseKey,
        );
        const authUrl = `https://${domain}/oauth/authorize/?client_id=${clientId}&response_type=code&state=${encodeURIComponent(state)}&redirect_uri=${encodeURIComponent(redirectUri)}`;
        
        return new Response(
          JSON.stringify({ auth_url: authUrl }),
          { headers: { ...corsFor(req), "Content-Type": "application/json" } }
        );
      }

      case "oauth_callback": {
        // This action should probably be handled differently (it's a GET usually)
        // But let's keep it for now and handle it safely
        const url = new URL(req.url);
        const code = url.searchParams.get("code");

        // `domain` da query era o vetor de C-007: o secret ia para o host do
        // chamador e o valor envenenado era gravado em bitrix24_tokens.domain.
        const dominio = resolverDominioBitrix24(Deno.env, null);
        if (!dominio.ok) {
          return jsonResponse(
            buildErrorBody(
              ERROR_CODES.INVALID_REQUEST,
              dominio.motivo,
              [],
              resolveContractVersion(req),
            ),
            400,
            { ...corsFor(req), "Content-Type": "application/json" },
            resolveContractVersion(req),
          );
        }
        const domain = dominio.domain;

        if (!code) {
          return new Response("Authorization code missing", { status: 400 });
        }

        const clientId = Deno.env.get("BITRIX24_CLIENT_ID");
        const clientSecret = Deno.env.get("BITRIX24_CLIENT_SECRET");
        
        const tokenResponse = await fetch(`https://${domain}/oauth/token/`, {
          // Etapa 183: prazo na chamada ao Bitrix.
          signal: AbortSignal.timeout(TIMEOUT_MEDIO_MS),
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({
            grant_type: "authorization_code",
            client_id: clientId!,
            client_secret: clientSecret!,
            code: code,
          }),
        });

        const tokens = await tokenResponse.json();
        
        if (tokens.error) {
          return jsonResponse(
            buildErrorBody(
              ERROR_CODES.INVALID_REQUEST,
              tokens.error,
              [],
              resolveContractVersion(req),
            ),
            400,
            { ...corsFor(req), "Content-Type": "application/json" },
            resolveContractVersion(req),
          );
        }

        const expiresAt = new Date(Date.now() + tokens.expires_in * 1000).toISOString();
        
        await supabase.from("bitrix24_tokens").upsert({
          domain: domain,
          access_token: tokens.access_token,
          refresh_token: tokens.refresh_token,
          expires_at: expiresAt,
        }, { onConflict: "domain" });

        return new Response(
          `<html><body><script>window.close(); window.opener?.postMessage('bitrix24_connected', '*');</script>Connected! You can close this window.</body></html>`,
          { headers: { "Content-Type": "text/html" } }
        );
      }

      case "refresh_token": {
        const { data: tokenData } = await supabase
          .from("bitrix24_tokens")
          .select("*")
          .single();

        if (!tokenData) {
          return jsonResponse(
            buildErrorBody(
              ERROR_CODES.INVALID_REQUEST,
              "No tokens found",
              [],
              resolveContractVersion(req),
            ),
            400,
            { ...corsFor(req), "Content-Type": "application/json" },
            resolveContractVersion(req),
          );
        }

        const dominioRefresh = resolverDominioBitrix24(Deno.env, tokenData.domain);
        if (!dominioRefresh.ok) {
          return jsonResponse(
            buildErrorBody(
              ERROR_CODES.INVALID_REQUEST,
              dominioRefresh.motivo,
              [],
              resolveContractVersion(req),
            ),
            400,
            { ...corsFor(req), "Content-Type": "application/json" },
            resolveContractVersion(req),
          );
        }

        // Recusa do provedor vira 400/502 com o codigo dele, nao 500 generico.
        const renovacao = await renovarTokenBitrix24(
          {
            env: Deno.env,
            fetch,
            domain: dominioRefresh.domain,
            persistir: async (novos) => {
              const { error } = await supabase
                .from("bitrix24_tokens")
                .update(novos)
                .eq("id", tokenData.id);
              return { error };
            },
          },
          tokenData as BitrixTokens & { id: string },
        );
        if (!renovacao.ok) {
          return new Response(
            JSON.stringify({ error: renovacao.error, detail: renovacao.detalhe }),
            { status: renovacao.status, headers: { ...corsFor(req), "Content-Type": "application/json" } }
          );
        }

        return new Response(
          JSON.stringify({ success: true }),
          { headers: { ...corsFor(req), "Content-Type": "application/json" } }
        );
      }

      case "sync_order": {
        // Já validado pelo contrato (orderId uuid + dealId string|number):
        // antes, um orderId inválido lançava ZodError e virava 500.
        const { orderId, dealId } = params as { orderId: string; dealId: string | number };
        
        const { data: tokenData } = await supabase
          .from("bitrix24_tokens")
          .select("*")
          .single();

        if (!tokenData) {
          return jsonResponse(
            buildErrorBody(
              ERROR_CODES.INVALID_REQUEST,
              "Bitrix24 not connected",
              [],
              resolveContractVersion(req),
            ),
            400,
            { ...corsFor(req), "Content-Type": "application/json" },
            resolveContractVersion(req),
          );
        }

        // Dominio confiavel: o gravado em bitrix24_tokens pode ter sido envenenado
        // por um callback antigo, entao o secret tem precedencia.
        const dominioSync = resolverDominioBitrix24(Deno.env, tokenData.domain);
        if (!dominioSync.ok) {
          return jsonResponse(
            buildErrorBody(
              ERROR_CODES.INVALID_REQUEST,
              dominioSync.motivo,
              [],
              resolveContractVersion(req),
            ),
            400,
            { ...corsFor(req), "Content-Type": "application/json" },
            resolveContractVersion(req),
          );
        }

        // Renova em processo, nao por HTTP contra esta mesma edge: o `verify_jwt = true`
        // de config.toml fazia o self-call sem Authorization voltar 401, e o token novo
        // nunca era usado. Agora o access_token renovado volta em `renovacao.accessToken`.
        let accessTokenAtual = tokenData.access_token;
        if (tokenExpirado(tokenData.expires_at, Date.now())) {
          const renovacao = await renovarTokenBitrix24(
            {
              env: Deno.env,
              fetch,
              domain: dominioSync.domain,
              persistir: async (novos) => {
                const { error } = await supabase
                  .from("bitrix24_tokens")
                  .update(novos)
                  .eq("id", tokenData.id);
                return { error };
              },
            },
            tokenData as BitrixTokens & { id: string },
          );
          if (!renovacao.ok) {
            // Antes: seguia com o token vencido e o CRM respondia erro de autorizacao.
            return new Response(
              JSON.stringify({
                error: `Falha ao renovar o token do Bitrix24: ${renovacao.error}`,
                detail: renovacao.detalhe,
              }),
              {
                status: renovacao.status >= 400 && renovacao.status < 500 ? 400 : 502,
                headers: { ...corsFor(req), "Content-Type": "application/json" },
              },
            );
          }
          accessTokenAtual = renovacao.accessToken;
        }

        const { data: order } = await supabase
          .from("lalamove_orders")
          .select("*, drivers(*)")
          .eq("id", orderId)
          .single();

        if (!order) {
          return jsonResponse(
            buildErrorBody(
              ERROR_CODES.INVALID_REQUEST,
              "Order not found",
              [],
              resolveContractVersion(req),
            ),
            404,
            { ...corsFor(req), "Content-Type": "application/json" },
            resolveContractVersion(req),
          );
        }

        const { data: stageMapping } = await supabase
          .from("bitrix24_stage_mappings")
          .select("*")
          .eq("lalamove_status", order.status)
          .single();

        // Etapa 129: sem mapeamento e sem padrao conhecido, a etapa do negocio fica
        // como esta. O "|| NEW" jogava DELIVERING/ASSIGNING_DRIVER de volta para a
        // primeira coluna a cada sincronizacao.
        const mapaEtapa = new Map<string, string>(
          stageMapping?.bitrix_stage_id
            ? [[String(order.status), stageMapping.bitrix_stage_id as string]]
            : [],
        );
        const etapaBitrix = bitrixStageFor(order.status, mapaEtapa);

        // Update deal in Bitrix24
        const dealFields: Record<string, string | number> = {
          ...(etapaBitrix ? { STAGE_ID: etapaBitrix } : {}),
          TITLE: `Pedido ${order.lalamove_id} - ${order.customer_name}`,
          UF_CRM_LALAMOVE_ID: order.lalamove_id,
          UF_CRM_PICKUP_ADDRESS: order.pickup_address,
          UF_CRM_DELIVERY_ADDRESS: order.delivery_address,
          UF_CRM_VEHICLE_TYPE: order.vehicle_type,
          UF_CRM_TOTAL_COST: order.total_cost,
          UF_CRM_CURRENCY: order.currency,
          UF_CRM_STATUS: order.status,
          UF_CRM_DRIVER_NAME: (order.drivers as { name?: string } | null)?.name || "",
          UF_CRM_DRIVER_PHONE: (order.drivers as { phone?: string } | null)?.phone || "",
          UF_CRM_SCHEDULED_AT: order.scheduled_at,
          UF_CRM_ESTIMATED_DELIVERY: order.estimated_delivery || "",
          UF_CRM_ACTUAL_DELIVERY: order.actual_delivery || "",
          UF_CRM_DISTANCE: order.distance_meters || 0,
          UF_CRM_SHARE_LINK: order.share_link || "",
        };

        const updateResponse = await fetch(
          `${urlPortalBitrix24(dominioSync.domain)}/rest/crm.deal.update?` +
          new URLSearchParams({
            auth: accessTokenAtual,
            id: dealId.toString(),
            fields: JSON.stringify(dealFields),
          }),
          { signal: AbortSignal.timeout(TIMEOUT_MEDIO_MS) },
        );

        const updateResult = await updateResponse.json();

        // Create activity
        const activityResponse = await fetch(
          `${urlPortalBitrix24(dominioSync.domain)}/rest/crm.activity.add?` +
          new URLSearchParams({
            auth: accessTokenAtual,
            fields: JSON.stringify({
              OWNER_TYPE_ID: 2, // Deal
              OWNER_ID: dealId,
              TYPE_ID: 2, // Task
              SUBJECT: `Status atualizado: ${order.status}`,
              DESCRIPTION: `Pedido Lalamove ${order.lalamove_id} atualizado para status ${order.status}`,
              RESPONSIBLE_ID: 1,
              COMPLETED: "Y",
            }),
          }),
          { signal: AbortSignal.timeout(TIMEOUT_MEDIO_MS) },
        );

        const activityResult = await activityResponse.json();

        // Save sync record
        await supabase.from("bitrix24_sync").upsert({
          order_id: orderId,
          deal_id: dealId,
          sync_status: updateResult.result ? "success" : "error",
          last_error: updateResult.error_description || null,
          synced_fields: dealFields,
          last_synced_at: new Date().toISOString(),
        }, { onConflict: "order_id" });

        // Save activity record
        if (activityResult.result) {
          await supabase.from("bitrix24_activities").insert({
            order_id: orderId,
            deal_id: dealId,
            activity_id: activityResult.result,
            activity_type: "status_update",
            subject: `Status atualizado: ${order.status}`,
          });
        }

        return new Response(
          JSON.stringify({ 
            // Etapa 244: erro de negocio do Bitrix volta em HTTP 200 com
            // {error_description}. Expor success: true aqui escondia a recusa.
            success: !!updateResult.result,
            error: updateResult.error_description ?? updateResult.error ?? null,
            deal_updated: updateResult.result,
            activity_created: activityResult.result 
          }),
          { headers: { ...corsFor(req), "Content-Type": "application/json" } }
        );
      }

      case "get_connection_status": {
        const { data: tokenData } = await supabase
          .from("bitrix24_tokens")
          .select("domain, expires_at")
          .single();

        return new Response(
          JSON.stringify({ 
            connected: !!tokenData,
            domain: tokenData?.domain,
            expires_at: tokenData?.expires_at,
          }),
          { headers: { ...corsFor(req), "Content-Type": "application/json" } }
        );
      }

      case "get_deals": {
        const { data: tokenData } = await supabase
          .from("bitrix24_tokens")
          .select("*")
          .single();

        if (!tokenData) {
          return jsonResponse(
            buildErrorBody(
              ERROR_CODES.INVALID_REQUEST,
              "Bitrix24 not connected",
              [],
              resolveContractVersion(req),
            ),
            400,
            { ...corsFor(req), "Content-Type": "application/json" },
            resolveContractVersion(req),
          );
        }

        const dominioLista = resolverDominioBitrix24(Deno.env, tokenData.domain);
        if (!dominioLista.ok) {
          return jsonResponse(
            buildErrorBody(
              ERROR_CODES.INVALID_REQUEST,
              dominioLista.motivo,
              [],
              resolveContractVersion(req),
            ),
            400,
            { ...corsFor(req), "Content-Type": "application/json" },
            resolveContractVersion(req),
          );
        }

        const response = await fetch(
          `${urlPortalBitrix24(dominioLista.domain)}/rest/crm.deal.list?` +
          new URLSearchParams({
            auth: tokenData.access_token,
            select: JSON.stringify(["ID", "TITLE", "STAGE_ID", "DATE_CREATE"]),
            order: JSON.stringify({ DATE_CREATE: "DESC" }),
          }),
          { signal: AbortSignal.timeout(TIMEOUT_MEDIO_MS) },
        );

        const result = await response.json();

        return new Response(
          JSON.stringify({ deals: result.result || [] }),
          { headers: { ...corsFor(req), "Content-Type": "application/json" } }
        );
      }

      case "disconnect": {
        await supabase.from("bitrix24_tokens").delete().neq("id", "");
        
        return new Response(
          JSON.stringify({ success: true }),
          { headers: { ...corsFor(req), "Content-Type": "application/json" } }
        );
      }

      default:
        return jsonResponse(
          buildErrorBody(
            ERROR_CODES.INVALID_REQUEST,
            "Unknown action",
            [],
            resolveContractVersion(req),
          ),
          400,
          { ...corsFor(req), "Content-Type": "application/json" },
          resolveContractVersion(req),
        );
    }
  } catch (error: unknown) {
    logger.error("Bitrix24 sync error:", error);
    return jsonResponse(
      buildErrorBody(
        ERROR_CODES.INVALID_REQUEST,
        "Internal server error",
        [],
        resolveContractVersion(req),
      ),
      500,
      { ...corsFor(req), "Content-Type": "application/json" },
      resolveContractVersion(req),
    );
  }
});
