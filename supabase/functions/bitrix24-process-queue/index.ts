import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { logger } from "../_shared/logger.ts";
import {
  errorResponse,
  parseJsonBody,
  resolveContractVersion,
  validateContract,
} from "../_shared/contract.ts";
import { getSchema } from "../_shared/schemas.ts";
import { resolverDominioBitrix24, urlPortalBitrix24 } from "../_shared/bitrix24-domain.ts";
import { trackContractUsage } from "../_shared/telemetry.ts";

import { corsFor } from "../_shared/cors.ts";
import { requireCronCaller } from "../_shared/dispatcher.ts";
import {
  gravarTokenSeNinguemRenovou,
  planejarAtividade,
  reservarLinhaDeSync,
} from "./concurrency.ts";
import { TIMEOUT_MEDIO_MS } from "../_shared/httpTimeout.ts";
import { contractSchemaResponse } from "../_shared/describe.ts";

serve(async (req) => {
  const contractRes = contractSchemaResponse(req, "bitrix24-process-queue");
  if (contractRes) return contractRes;
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsFor(req) });
  }

  // DT-04: edge publicada com verify_jwt=false. So o agendador ou o service_role.
  const semPermissao = await requireCronCaller(req);
  if (semPermissao) return semPermissao;

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    // Contrato de entrada (formato único de erro 422 + versão v1/v2):
    // supabase/functions/_shared/contract.ts e _shared/schemas.ts.
    const contractVersion = resolveContractVersion(req);
    trackContractUsage("bitrix24-process-queue", contractVersion);
    const parsedBody = await parseJsonBody(req, contractVersion);
    if (!parsedBody.ok) return errorResponse(parsedBody, corsFor(req));
    const contract = validateContract(
      getSchema("bitrix24-process-queue", contractVersion),
      parsedBody.value,
      contractVersion,
    );
    if (!contract.ok) return errorResponse(contract, corsFor(req));
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    logger.log("Processing Bitrix24 sync queue...");

    // QA-199: linha reservada por uma execucao que morreu no meio (timeout,
    // deploy) voltaria para a fila sozinha. Sem isso ela ficaria em
    // 'processing' para sempre e o CRM pararia de receber aquele pedido.
    try {
      const { data: devolvidas, error: erroDevolucao } = await supabase
        .rpc("devolver_bitrix24_sync_travado", { p_idade_minutos: 10 });
      if (erroDevolucao) {
        logger.error("Falha ao devolver reservas expiradas:", erroDevolucao);
      } else if (Number(devolvidas) > 0) {
        logger.log(`Reservas expiradas devolvidas para a fila: ${devolvidas}`);
      }
    } catch (erroDevolucao) {
      // A funcao nasce na migration da mesma PR; se ela ainda nao estiver no
      // banco, nao pode derrubar o dreno da fila.
      logger.error("devolver_bitrix24_sync_travado indisponivel:", erroDevolucao);
    }

    // Get pending sync records
    const { data: pendingSyncs, error: fetchError } = await supabase
      .from("bitrix24_sync")
      .select("*, lalamove_orders(*, drivers(*))")
      .eq("sync_status", "pending")
      .limit(10);

    if (fetchError) {
      logger.error("Error fetching pending syncs:", fetchError);
      throw fetchError;
    }

    if (!pendingSyncs || pendingSyncs.length === 0) {
      logger.log("No pending syncs found");
      return new Response(
        JSON.stringify({ processed: 0, message: "No pending syncs" }),
        { headers: { ...corsFor(req), "Content-Type": "application/json" } }
      );
    }

    logger.log(`Found ${pendingSyncs.length} pending syncs`);

    // Get Bitrix24 token
    const { data: tokenData, error: tokenError } = await supabase
      .from("bitrix24_tokens")
      .select("*")
      .limit(1)
      .maybeSingle();

    if (tokenError || !tokenData) {
      logger.error("No Bitrix24 token found, marking syncs as error");
      
      // Mark all as error - no token configured
      for (const sync of pendingSyncs) {
        await supabase
          .from("bitrix24_sync")
          .update({ 
            sync_status: "error", 
            last_error: "Bitrix24 not connected" 
          })
          .eq("id", sync.id)
          .eq("sync_status", "pending");
      }
      
      return new Response(
        JSON.stringify({ processed: 0, error: "Bitrix24 not connected" }),
        { headers: { ...corsFor(req), "Content-Type": "application/json" } }
      );
    }

    // O dominio gravado pode ter sido envenenado por um callback antigo (C-007):
    // o secret BITRIX24_DOMAIN tem precedencia e a requisicao nunca o define.
    const dominio = resolverDominioBitrix24(Deno.env, tokenData.domain);
    if (!dominio.ok) {
      logger.error(`Dominio Bitrix24 invalido: ${dominio.motivo}`);
      return new Response(
        JSON.stringify({ error: dominio.motivo }),
        { status: 400, headers: { ...corsFor(req), "Content-Type": "application/json" } },
      );
    }

    // Check if token needs refresh
    if (new Date(tokenData.expires_at) < new Date()) {
      logger.log("Token expired, refreshing...");
      
      const clientId = Deno.env.get("BITRIX24_CLIENT_ID");
      const clientSecret = Deno.env.get("BITRIX24_CLIENT_SECRET");

      if (!clientId || !clientSecret) {
        logger.error("Missing Bitrix24 credentials");
        return new Response(
          JSON.stringify({ error: "Missing Bitrix24 credentials" }),
          { status: 400, headers: { ...corsFor(req), "Content-Type": "application/json" } }
        );
      }

      const tokenResponse = await fetch(`${urlPortalBitrix24(dominio.domain)}/oauth/token/`, {
        method: "POST",
        // Etapa 183: prazo na chamada ao Bitrix.
        signal: AbortSignal.timeout(TIMEOUT_MEDIO_MS),
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          grant_type: "refresh_token",
          client_id: clientId,
          client_secret: clientSecret,
          refresh_token: tokenData.refresh_token,
        }),
      });

      const tokens = await tokenResponse.json();
      
      if (tokens.error) {
        logger.error("Token refresh failed:", tokens.error);
        return new Response(
          JSON.stringify({ error: "Token refresh failed" }),
          { status: 400, headers: { ...corsFor(req), "Content-Type": "application/json" } }
        );
      }

      const expiresAt = new Date(Date.now() + tokens.expires_in * 1000).toISOString();

      // Etapa 199: update condicional ao expires_at lido. Se nenhuma linha voltar,
      // outra execucao renovou primeiro — reler em vez de renovar de novo (o
      // Bitrix24 invalida o refresh_token anterior a cada troca).
      const gravacao = await gravarTokenSeNinguemRenovou(supabase, tokenData, {
        access_token: tokens.access_token,
        refresh_token: tokens.refresh_token,
        expires_at: expiresAt,
      });

      if (gravacao.erro) {
        logger.error("Token refresh failed:", gravacao.erro);
        return new Response(
          JSON.stringify({ error: "Token refresh failed" }),
          { status: 400, headers: { ...corsFor(req), "Content-Type": "application/json" } },
        );
      }

      if (!gravacao.ganhou) {
        logger.log("Outra execucao renovou o token antes; relendo em vez de renovar");
        const { data: relido, error: releituraErro } = await supabase
          .from("bitrix24_tokens")
          .select("*")
          .eq("id", tokenData.id)
          .maybeSingle();
        if (releituraErro || !relido) {
          logger.error("Token refresh failed:", releituraErro);
          return new Response(
            JSON.stringify({ error: "Token refresh failed" }),
            { status: 400, headers: { ...corsFor(req), "Content-Type": "application/json" } },
          );
        }
        tokenData.access_token = relido.access_token;
      } else {
        tokenData.access_token = tokens.access_token;
      }
    }

    // Get stage mappings
    const { data: stageMappings } = await supabase
      .from("bitrix24_stage_mappings")
      .select("*");

    const stageMap = new Map(
      stageMappings?.map(m => [m.lalamove_status, m.bitrix_stage_id]) || []
    );

    let processed = 0;
    let errors = 0;
    let skipped = 0;

    // Process each pending sync
    for (const sync of pendingSyncs) {
      // QA-199: claim atomico. So processa quem conseguiu trocar a linha de
      // 'pending' para 'processing'; quem perdeu a corrida para outra execucao
      // (cron, botao da tela, dispatcher) pula — senao o mesmo deal recebia
      // dois crm.deal.update iguais.
      const { reservou, erro: erroReserva } = await reservarLinhaDeSync(supabase, sync.id);
      if (erroReserva) {
        logger.error(`Falha ao reservar sync ${sync.id}:`, erroReserva);
        errors++;
        continue;
      }
      if (!reservou) {
        logger.log(`Sync ${sync.id} ja reservado por outra execucao; pulando`);
        skipped++;
        continue;
      }

      try {
        const order = sync.lalamove_orders;
        if (!order) {
          logger.log(`No order found for sync ${sync.id}`);
          await supabase
            .from("bitrix24_sync")
            .update({ sync_status: "error", last_error: "Order not found" })
            .eq("id", sync.id)
            .eq("sync_status", "processing");
          errors++;
          continue;
        }

        logger.log(`Processing sync for order ${order.lalamove_id}, deal ${sync.deal_id}`);

        // Etapa 129: sem mapeamento, a etapa do negocio fica como esta. O fallback
        // "NEW" jogava DELIVERING (e qualquer status novo do enum) para o inicio do
        // funil — a integracao andava para tras no momento mais avancado da entrega.
        const etapaBitrix: string | undefined = stageMap.get(order.status);
        if (!etapaBitrix) {
          // logger.warn so escreve em dev; em producao o buraco de mapeamento
          // precisa aparecer no log da edge function.
          logger.error(
            `Sem mapeamento de etapa para o status ${order.status} do pedido ${order.lalamove_id}; etapa do negocio preservada`,
          );
        }

        const dealFields: Record<string, unknown> = {
          ...(etapaBitrix ? { STAGE_ID: etapaBitrix } : {}),
          TITLE: `Pedido ${order.lalamove_id} - ${order.customer_name}`,
          UF_CRM_LALAMOVE_ID: order.lalamove_id,
          UF_CRM_PICKUP_ADDRESS: order.pickup_address,
          UF_CRM_DELIVERY_ADDRESS: order.delivery_address,
          UF_CRM_VEHICLE_TYPE: order.vehicle_type,
          UF_CRM_TOTAL_COST: order.total_cost,
          UF_CRM_CURRENCY: order.currency,
          UF_CRM_STATUS: order.status,
          UF_CRM_DRIVER_NAME: order.drivers?.name || "",
          UF_CRM_DRIVER_PHONE: order.drivers?.phone || "",
          UF_CRM_SCHEDULED_AT: order.scheduled_at,
          UF_CRM_ESTIMATED_DELIVERY: order.estimated_delivery || "",
          UF_CRM_ACTUAL_DELIVERY: order.actual_delivery || "",
          UF_CRM_DISTANCE: order.distance_meters || 0,
          UF_CRM_SHARE_LINK: order.share_link || "",
        };

        // Update deal in Bitrix24
        const updateResponse = await fetch(
          `${urlPortalBitrix24(dominio.domain)}/rest/crm.deal.update`,
          {
            method: "POST",
            signal: AbortSignal.timeout(TIMEOUT_MEDIO_MS),
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              auth: tokenData.access_token,
              id: sync.deal_id,
              fields: dealFields,
            }),
          }
        );

        const updateResult = await updateResponse.json();
        logger.log(`Deal update result:`, updateResult);

        // Create activity for status change — só se esta transição ainda não foi
        // registrada para o negócio (etapa 199: duas execuções sobrepostas liam
        // as mesmas linhas e criavam duas atividades iguais no histórico).
        const { data: atividadesExistentes } = await supabase
          .from("bitrix24_activities")
          .select("deal_id, activity_type, subject")
          .eq("deal_id", sync.deal_id);

        const plano = planejarAtividade(sync.deal_id, order.status, atividadesExistentes ?? []);
        let activityResult: { result?: number } = {};

        if (plano.criar) {
          const activityResponse = await fetch(
            `${urlPortalBitrix24(dominio.domain)}/rest/crm.activity.add`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                auth: tokenData.access_token,
                fields: {
                  OWNER_TYPE_ID: 2,
                  OWNER_ID: sync.deal_id,
                  TYPE_ID: 2,
                  SUBJECT: plano.subject,
                  DESCRIPTION: `Pedido Lalamove ${order.lalamove_id} atualizado automaticamente para status ${order.status}`,
                  RESPONSIBLE_ID: 1,
                  COMPLETED: "Y",
                },
              }),
            }
          );

          activityResult = await activityResponse.json();
          logger.log(`Activity create result:`, activityResult);
        } else {
          logger.log(`Atividade ja registrada para o deal ${sync.deal_id}; nao duplicando`);
        }

        // Update sync record
        await supabase
          .from("bitrix24_sync")
          .update({
            sync_status: updateResult.result ? "success" : "error",
            last_error: updateResult.error_description || null,
            synced_fields: dealFields,
            last_synced_at: new Date().toISOString(),
          })
          .eq("id", sync.id)
          .eq("sync_status", "processing");

        // Save activity if created
        if (activityResult.result) {
          await supabase.from("bitrix24_activities").insert({
            order_id: order.id,
            deal_id: sync.deal_id,
            activity_id: activityResult.result,
            activity_type: plano.criar ? plano.type : "auto_status_update",
            subject: `Status atualizado: ${order.status}`,
          });
        }

        // Etapa 244: a linha acima ja gravou sync_status "error" quando o Bitrix
        // recusou; contar como processada fazia o relatorio {processed, errors}
        // divergir do banco e escondia a falha da operacao.
        if (updateResult.result) processed++;
        else errors++;
      } catch (syncError) {
        logger.error(`Error processing sync ${sync.id}:`, syncError);
        
        await supabase
          .from("bitrix24_sync")
          .update({ 
            sync_status: "error", 
            last_error: syncError instanceof Error ? syncError.message : "Unknown error" 
          })
          .eq("id", sync.id)
          .eq("sync_status", "processing");
        
        errors++;
      }
    }

    logger.log(`Processed ${processed} syncs, ${errors} errors`);

    return new Response(
      JSON.stringify({ processed, errors, skipped, total: pendingSyncs.length }),
      { headers: { ...corsFor(req), "Content-Type": "application/json" } }
    );
  } catch (error) {
    logger.error("Queue processing error:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return new Response(
      JSON.stringify({ error: "Internal server error" }),
      { status: 500, headers: { ...corsFor(req), "Content-Type": "application/json" } }
    );
  }
});
