// Edge `bitrix24-spa-sync` — sincroniza o pedido com o SPA 1690 do Bitrix24.
//
// MOTIVO (achado AI-1.7/B21): a operacao vive no SPA 1690 (funil 730, `crm.item.*`,
// campos `ufCrm276_*`), mas o repositorio so falava `crm.deal.*`. A tabela
// `bitrix24_spa_sync` existia desde 20261122120100 e nenhum codigo a lia: o card
// do CRM nunca acompanhava o pedido criado pelo painel.
//
// AUTENTICACAO DO BITRIX — duas formas, nesta ordem:
//   1. `BITRIX24_WEBHOOK_URL` (ex.: https://portal.bitrix24.com.br/rest/1/<token>/):
//      e o modelo que a operacao ja usa no n8n e nao depende de OAuth.
//   2. OAuth2 ja gravado em `bitrix24_tokens` (renovando o token vencido em
//      processo, como `bitrix24-sync` faz — self-call HTTP dava 401).
// Sem nenhuma das duas a edge devolve `skipped`, nunca 500: o `job-worker` cai
// no fluxo de deals antigo e nada regride.
//
// SEGURANCA: `verify_jwt = true` no config.toml. Chamada de cron/edge chega com
// Bearer de service_role (isServiceRoleCaller cobre o JWT dos crons); humano
// precisa de admin ou manager.

import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient, type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.89.0";
import { logger } from "../_shared/logger.ts";
import {
  buildErrorBody,
  errorResponse,
  ERROR_CODES,
  jsonResponse,
  parseJsonBody,
  resolveContractVersion,
  validateContract,
} from "../_shared/contract.ts";
import { getSchema } from "../_shared/schemas.ts";
import { trackContractUsage } from "../_shared/telemetry.ts";
import { resolverDominioBitrix24, urlPortalBitrix24 } from "../_shared/bitrix24-domain.ts";
import { renovarTokenBitrix24, tokenExpirado } from "../_shared/bitrix24-token.ts";
import { corsFor } from "../_shared/cors.ts";
import { TIMEOUT_MEDIO_MS } from "../_shared/httpTimeout.ts";
import { contractSchemaResponse } from "../_shared/describe.ts";
import { isServiceRoleCaller, requireRole } from "../_shared/auth.ts";
import {
  decidirSync,
  erroDaResposta,
  extrairIdDoComentario,
  extrairSpaId,
  montarCamposItem,
  resolverStage,
  SPA_CATEGORY_ID,
  SPA_ENTITY_TYPE_ID,
} from "./mapping.ts";
import { planejarAtividadeMensagem } from "../_shared/messaging/bitrix-activity.ts";

interface BitrixTokens {
  id: string;
  access_token: string;
  refresh_token: string;
  expires_at: string;
  domain: string | null;
}

/** Base REST + par de autorizacao que a chamada vai usar. */
type Autorizacao =
  | { ok: true; base: string; autenticacao: { auth: string } | null; origem: "webhook" | "oauth" }
  | { ok: false; motivo: string; pular: boolean };


/**
 * Webhook de entrada tem precedencia: e o modo que a operacao usa e nao pede
 * refresh. A URL e normalizada para terminar em `/` porque `crm.item.*` entra
 * como sufixo.
 */
function baseDoWebhook(urlBruta: string | undefined): string | null {
  const valor = (urlBruta ?? "").trim();
  if (!valor) return null;
  // So https e so portal Bitrix: a URL vem de secret, mas validar evita que um
  // valor errado mande os dados do pedido para um host qualquer.
  if (!/^https:\/\/[a-z0-9.-]+\/rest\//iu.test(valor)) return null;
  return valor.endsWith("/") ? valor : `${valor}/`;
}

async function resolverAutorizacao(supabase: SupabaseClient): Promise<Autorizacao> {
  const baseWebhook = baseDoWebhook(Deno.env.get("BITRIX24_WEBHOOK_URL"));
  if (baseWebhook) return { ok: true, base: baseWebhook, autenticacao: null, origem: "webhook" };

  const { data: tokenData } = await supabase.from("bitrix24_tokens").select("*").single();
  if (!tokenData) {
    return {
      ok: false,
      pular: true,
      motivo:
        "Bitrix24 nao configurado: defina BITRIX24_WEBHOOK_URL ou conecte via OAuth (sem isso o fluxo de deals continua valendo)",
    };
  }

  const dominio = resolverDominioBitrix24(Deno.env, tokenData.domain);
  if (!dominio.ok) return { ok: false, pular: false, motivo: dominio.motivo };

  let accessToken = tokenData.access_token as string;
  if (tokenExpirado(tokenData.expires_at, Date.now())) {
    const renovacao = await renovarTokenBitrix24(
      {
        env: Deno.env,
        fetch,
        domain: dominio.domain,
        persistir: async (novos) => {
          const { error } = await supabase
            .from("bitrix24_tokens")
            .update(novos)
            .eq("id", (tokenData as BitrixTokens).id);
          return { error };
        },
      },
      tokenData as BitrixTokens,
    );
    if (!renovacao.ok) {
      return {
        ok: false,
        pular: false,
        motivo: `Falha ao renovar o token do Bitrix24: ${renovacao.error}${renovacao.detalhe ? ` (${renovacao.detalhe})` : ""}`,
      };
    }
    accessToken = renovacao.accessToken;
  }

  return {
    ok: true,
    base: `${urlPortalBitrix24(dominio.domain)}/rest/`,
    autenticacao: { auth: accessToken },
    origem: "oauth",
  };
}

interface ChamadaBitrix {
  ok: boolean;
  status: number;
  corpo: unknown;
  erro: string | null;
}

async function chamarMetodo(
  autorizacao: Extract<Autorizacao, { ok: true }>,
  metodo: string,
  corpo: Record<string, unknown>,
): Promise<ChamadaBitrix> {
  const enviar = autorizacao.autenticacao ? { ...corpo, ...autorizacao.autenticacao } : corpo;
  try {
    const resposta = await fetch(`${autorizacao.base}${metodo}.json`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(enviar),
      signal: AbortSignal.timeout(TIMEOUT_MEDIO_MS),
    });
    const json = await resposta.json().catch(() => null);
    const erroNegocio = erroDaResposta(json);
    return {
      ok: resposta.ok && !erroNegocio,
      status: resposta.status,
      corpo: json,
      erro: erroNegocio ?? (resposta.ok ? null : `Bitrix24 respondeu ${resposta.status}`),
    };
  } catch (erro) {
    const detalhe = erro instanceof Error ? erro.message : "falha de rede";
    return { ok: false, status: 0, corpo: null, erro: `Bitrix24 indisponivel: ${detalhe}` };
  }
}

/**
 * Etapa 118 do plano de mensageria: mensagem do ledger -> comentario na timeline
 * do card do SPA. A operacao le o CRM, nao o Lalamove; sem isso ela nao sabe o
 * que foi dito ao motorista nem se ele respondeu.
 *
 * `crm.timeline.comment.add` e a mesma chamada que o stage ja usa abaixo
 * (`ENTITY_TYPE: DYNAMIC_1690`), entao nao existe um segundo caminho de escrita
 * para manter. `bitrix24_activities.notification_message_id` e unico: job
 * retentado nao duplica o comentario.
 *
 * Devolve `{status, corpo}` para o `serve` so embrulhar: a decisao de 200/409/502
 * pertence a regra, nao ao transporte.
 */
async function registrarAtividadeDeMensagem(
  supabase: SupabaseClient,
  pedido: Record<string, unknown>,
  spaIdDoRegistro: number | null,
  mensagemId: string | undefined,
): Promise<{ status: number; corpo: Record<string, unknown> }> {
  if (!mensagemId) {
    return { status: 422, corpo: { success: false, error: "messageId é obrigatório para action=activity" } };
  }

  const { data: mensagem, error: erroMensagem } = await supabase
    .from("notification_messages")
    .select("direction, channel, event, role, status, template_key, body_preview, error_code")
    .eq("id", mensagemId)
    .maybeSingle();
  if (erroMensagem || !mensagem) {
    return { status: 404, corpo: { success: false, error: "Mensagem nao encontrada no ledger" } };
  }

  const spaId = spaIdDoRegistro ?? (Number(pedido.spa_id) > 0 ? Number(pedido.spa_id) : null);
  if (!spaId) {
    // Sem card nao ha timeline. `skipped` evita retentativa infinita na fila
    // enquanto o pedido nao passa pelo `sync_order`.
    return {
      status: 200,
      corpo: { success: true, skipped: true, motivo: "Pedido sem spa_id: nao existe card no SPA para comentar" },
    };
  }

  const { data: jaRegistrada } = await supabase
    .from("bitrix24_activities")
    .select("id")
    .eq("notification_message_id", mensagemId)
    .maybeSingle();
  if (jaRegistrada) {
    return { status: 200, corpo: { success: true, skipped: true, motivo: "Atividade ja registrada para esta mensagem" } };
  }

  const autorizacao = await resolverAutorizacao(supabase);
  if (!autorizacao.ok) {
    return {
      status: autorizacao.pular ? 200 : 502,
      corpo: { success: false, skipped: autorizacao.pular, error: autorizacao.motivo },
    };
  }

  const plano = planejarAtividadeMensagem(mensagem);
  const comentario = await chamarMetodo(autorizacao, "crm.timeline.comment.add", {
    fields: {
      ENTITY_ID: spaId,
      ENTITY_TYPE: `DYNAMIC_${SPA_ENTITY_TYPE_ID}`,
      COMMENT: plano.description,
    },
  });
  if (!comentario.ok) {
    logger.error("bitrix24-spa-sync: comentario de mensagem recusado", {
      mensagemId,
      spaId,
      erro: comentario.erro,
    });
    return { status: 502, corpo: { success: false, error: comentario.erro, spa_id: spaId } };
  }

  const activityId = extrairIdDoComentario(comentario.corpo);
  if (activityId === null) {
    // `bitrix24_activities.activity_id` e NOT NULL: sem id nao ha linha para
    // gravar. O comentario ja esta no card, entao devolver sucesso (e nao 502)
    // e o certo — retentar duplicaria o comentario no historico.
    logger.warn("bitrix24-spa-sync: comentario criado sem id na resposta", { mensagemId, spaId });
    return {
      status: 200,
      corpo: {
        success: true,
        spa_id: spaId,
        activityId: null,
        activity_type: plano.activity_type,
        subject: plano.subject,
        registrado: false,
        motivo: "Bitrix24 nao devolveu o id do comentario; atividade nao registrada no banco",
      },
    };
  }

  const { error: erroAtividade } = await supabase.from("bitrix24_activities").insert({
    order_id: pedido.id,
    spa_id: spaId,
    notification_message_id: mensagemId,
    activity_id: activityId,
    activity_type: plano.activity_type,
    subject: plano.subject,
  });
  // 23505 = outro worker registrou a mesma mensagem entre a checagem e o insert;
  // o comentario ja existe, entao nao e falha.
  if (erroAtividade && erroAtividade.code !== "23505") {
    logger.error("bitrix24-spa-sync: comentario criado mas bitrix24_activities nao gravou", {
      mensagemId,
      spaId,
      erro: erroAtividade.message,
    });
  }

  return {
    status: 200,
    corpo: {
      success: true,
      entityTypeId: SPA_ENTITY_TYPE_ID,
      spa_id: spaId,
      activityId,
      activity_type: plano.activity_type,
      subject: plano.subject,
      origem_auth: autorizacao.origem,
    },
  };
}

serve(async (req) => {  const contractRes = contractSchemaResponse(req, "bitrix24-spa-sync");
  if (contractRes) return contractRes;
  if (req.method === "OPTIONS") return new Response(null, { headers: corsFor(req) });

  const versao = resolveContractVersion(req);
  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const autorizado =
      (await isServiceRoleCaller(req)) || (await requireRole(req, ["admin", "manager"])).error === null;
    if (!autorizado) {
      return jsonResponse(
        buildErrorBody(ERROR_CODES.UNAUTHORIZED, "Sem permissao para sincronizar o SPA do Bitrix24", [], versao),
        403,
        corsFor(req),
        versao,
      );
    }

    trackContractUsage("bitrix24-spa-sync", versao);
    const parsedBody = await parseJsonBody(req, versao);
    if (!parsedBody.ok) return errorResponse(parsedBody, corsFor(req));
    const contract = validateContract(
      getSchema("bitrix24-spa-sync", versao),
      parsedBody.value ?? {},
      versao,
    );
    if (!contract.ok) return errorResponse(contract, corsFor(req));

    const { action, orderId, status, messageId } = contract.data as {
      action: "sync_order" | "preview_order" | "activity";
      orderId: string;
      status?: string;
      messageId?: string;
    };

    const { data: pedido, error: erroPedido } = await supabase
      .from("lalamove_orders")
      .select("*")
      .eq("id", orderId)
      .single();
    if (erroPedido || !pedido) {
      return jsonResponse(
        buildErrorBody(ERROR_CODES.VALIDATION_FAILED, "Pedido nao encontrado", [], versao),
        404,
        corsFor(req),
        versao,
      );
    }

    const { data: mapeamentos } = await supabase
      .from("bitrix24_stage_mappings")
      .select("lalamove_status, bitrix_stage_id");
    const { data: registro } = await supabase
      .from("bitrix24_spa_sync")
      .select("spa_id, last_stage, sync_status")
      .eq("order_id", orderId)
      .maybeSingle();

    // Etapa 118: comentario na timeline do card. Sai antes de montar stage/campos
    // porque registrar mensagem nao mexe em funil — so escreve historico.
    if (action === "activity") {
      const atividade = await registrarAtividadeDeMensagem(
        supabase,
        pedido,
        registro?.spa_id ?? null,
        messageId,
      );
      return jsonResponse(atividade.corpo, atividade.status, corsFor(req), versao);
    }

    // `stop_id` (19 digitos da cotacao) fica em `lalamove_stops`, nao no pedido.
    // A primeira parada e a coleta e a ultima e a entrega; com uma parada so nao
    // ha entrega distinta, e mandar a mesma id nos dois campos seria mentira.
    const { data: paradas } = await supabase
      .from("lalamove_stops")
      .select("stop_index, stop_id")
      .eq("order_id", orderId)
      .order("stop_index", { ascending: true });
    const stopColeta = paradas?.[0]?.stop_id ?? null;
    const stopEntrega = paradas && paradas.length > 1 ? paradas[paradas.length - 1].stop_id : null;

    const categoria =
      Number(pedido.spa_category_id) > 0 ? Number(pedido.spa_category_id) : SPA_CATEGORY_ID;
    const statusAlvo = status ?? pedido.status;
    const stageDestino = resolverStage(statusAlvo, mapeamentos ?? [], categoria);
    // Endereco/telefone digitados pelo operador so entram quando o pedido
    // realmente tem valor (montarCamposItem descarta vazio).
    const campos = montarCamposItem({
      ...pedido,
      status: statusAlvo,
      stop_coleta: stopColeta,
      stop_entrega: stopEntrega,
    });
    const decisao = decidirSync(pedido.spa_id, registro, stageDestino);

    if (action === "preview_order") {
      return jsonResponse(
        {
          success: true,
          entityTypeId: SPA_ENTITY_TYPE_ID,
          categoryId: categoria,
          stageId: stageDestino,
          decisao,
          campos,
        },
        200,
        corsFor(req),
        versao,
      );
    }

    const autorizacao = await resolverAutorizacao(supabase);
    if (!autorizacao.ok) {
      // `pular` = integracao ainda nao configurada. O chamador (job-worker) usa
      // isso para seguir no fluxo de deals em vez de tratar como falha.
      return jsonResponse(
        { success: false, skipped: autorizacao.pular, error: autorizacao.motivo },
        autorizacao.pular ? 200 : 502,
        corsFor(req),
        versao,
      );
    }

    if (decisao.acao === "pular") {
      return jsonResponse(
        { success: true, skipped: false, action: "pular", stageId: stageDestino, motivo: decisao.motivo },
        200,
        corsFor(req),
        versao,
      );
    }

    let spaId = registro?.spa_id ?? pedido.spa_id ?? null;
    let chamada: ChamadaBitrix;

    if (decisao.acao === "criar") {
      chamada = await chamarMetodo(autorizacao, "crm.item.add", {
        entityTypeId: SPA_ENTITY_TYPE_ID,
        fields: { categoryId: categoria, stageId: stageDestino, title: `Pedido ${pedido.lalamove_id}`, ...campos },
      });
      const criado = extrairSpaId(chamada.corpo);
      if (chamada.ok && criado) {
        spaId = criado;
        await supabase.from("lalamove_orders").update({ spa_id: criado }).eq("id", orderId);
      } else if (chamada.ok) {
        chamada = { ...chamada, ok: false, erro: "Bitrix24 criou o item sem devolver o id" };
      }
    } else {
      chamada = await chamarMetodo(autorizacao, "crm.item.update", {
        entityTypeId: SPA_ENTITY_TYPE_ID,
        id: spaId,
        fields: { stageId: stageDestino, ...campos },
      });
    }

    // `spa_id` e NOT NULL em bitrix24_spa_sync: sem id nao ha o que registrar.
    if (spaId) {
      const { error: erroUpsert } = await supabase.from("bitrix24_spa_sync").upsert(
        {
          order_id: orderId,
          spa_id: spaId,
          category_id: categoria,
          last_stage: chamada.ok ? stageDestino : registro?.last_stage ?? null,
          last_synced_at: chamada.ok ? new Date().toISOString() : null,
          last_error: chamada.erro,
          sync_status: chamada.ok ? "success" : "error",
          updated_at: new Date().toISOString(),
        },
        { onConflict: "order_id" },
      );
      if (erroUpsert) {
        logger.error("bitrix24-spa-sync: falha ao gravar bitrix24_spa_sync", {
          orderId,
          erro: erroUpsert.message,
        });
      }
    }

    // Comentario na timeline so quando o stage muda: sem isso o card viraria
    // ruido com dezenas de comentarios por pedido.
    const stageAnterior = registro?.last_stage ?? null;
    if (chamada.ok && spaId && stageAnterior !== stageDestino) {
      const comentario = await chamarMetodo(autorizacao, "crm.timeline.comment.add", {
        fields: {
          ENTITY_ID: spaId,
          ENTITY_TYPE: `DYNAMIC_${SPA_ENTITY_TYPE_ID}`,
          COMMENT: `Lalamove: pedido ${pedido.lalamove_id} em ${statusAlvo} (stage ${stageDestino}).`,
        },
      });
      if (!comentario.ok) {
        logger.warn("bitrix24-spa-sync: comentario na timeline falhou", {
          orderId,
          erro: comentario.erro,
        });
      }
    }

    if (!chamada.ok) {
      logger.error("bitrix24-spa-sync: Bitrix24 recusou a atualizacao", {
        orderId,
        stageId: stageDestino,
        erro: chamada.erro,
      });
      return jsonResponse(
        {
          success: false,
          error: chamada.erro,
          entityTypeId: SPA_ENTITY_TYPE_ID,
          spa_id: spaId,
          stageId: stageDestino,
        },
        502,
        corsFor(req),
        versao,
      );
    }

    return jsonResponse(
      {
        success: true,
        action: decisao.acao,
        entityTypeId: SPA_ENTITY_TYPE_ID,
        spa_id: spaId,
        stageId: stageDestino,
        origem_auth: autorizacao.origem,
        campos_enviados: Object.keys(campos),
      },
      200,
      corsFor(req),
      versao,
    );
  } catch (erro) {
    logger.error("bitrix24-spa-sync: erro inesperado", {
      erro: erro instanceof Error ? erro.message : String(erro),
    });
    return jsonResponse(
      buildErrorBody(ERROR_CODES.INTERNAL_ERROR, "Falha ao sincronizar o SPA do Bitrix24", [], versao),
      500,
      corsFor(req),
      versao,
    );
  }
});
