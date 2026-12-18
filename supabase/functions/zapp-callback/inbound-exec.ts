/**
 * Etapa 114 (parte I/O): grava no banco o que `planInboundAction` decidiu.
 *
 * O plano e puro e testado sem banco; aqui so traduzimos cada efeito em escrita,
 * sempre best-effort: uma resposta do motorista nunca pode virar 5xx no callback
 * do Zapp (ele reenfileira e o motorista recebe duplicado). Efeito que nao deu
 * para gravar volta em `failed` e vira log.
 *
 * Limites reais do schema, que explicam os "skipped":
 * - `driver_incidents.driver_id` e NOT NULL — sem motorista o problema vira badge;
 * - `tracking_events` exige latitude/longitude — sem posicao conhecida nao ha evento;
 * - `lalamove_stop_proofs` separa POP de POD e `lalamove_stops` nao tipifica a
 *   parada, entao foto de comprovante fica no inbox ate a parada ser tipificada.
 */

import type { LedgerClient } from "./ledger.ts";
import type {
  InboundEffect,
  InboundPlan,
} from "../_shared/messaging/inbound-actions.ts";
import { maskPhone } from "../_shared/phone.ts";

/** Dados resolvidos da resposta, para executar o plano. */
export interface InboundRow {
  orderId: string | null;
  driverId: string | null;
  stopId: string | null;
  /** Telefone do remetente; o opt-out vale para ele, nao para a corrida. */
  phone: string | null;
  /** Id da linha inbound recem-gravada, para amarrar o rastro. */
  messageId: string | null;
  text: string;
  mediaUrl: string | null;
  /** Posicao conhecida (enviada na mensagem ou a ultima do rastreio). */
  position?: { lat: number; lng: number } | null;
}

export interface ExecuteResult {
  /** Efeitos efetivamente gravados, no formato `kind:detalhe` (vira log). */
  applied: string[];
  /** Efeitos que o schema nao permite gravar agora. */
  skipped: Array<{ reason: string; effect: string }>;
  /** Efeitos que o banco recusou. */
  failed: Array<{ reason: string; effect: string }>;
}

function isUniqueViolation(error: { message: string; code?: string } | null): boolean {
  return !!error && (error.code === "23505" || /duplicate key/i.test(error.message));
}

/**
 * Etapas 92/117: opt-out do motorista corta o canal automatico, entao a operacao
 * precisa de um aviso para resolver por telefone. Um alerta aberto por numero e
 * a trava: a segunda resposta "SAIR" do mesmo telefone nao abre outro.
 * Devolve `true` quando o alerta NAO pode ser aberto (o opt-out em si vale).
 */
async function openOptOutAlert(client: LedgerClient, row: InboundRow): Promise<boolean> {
  if (!row.phone) return true;
  try {
    const { data, error: readError } = await client
      .from("alerts")
      .select("id, metadata, is_dismissed")
      .eq("type", "DRIVER_OPT_OUT")
      .limit(50);
    if (readError) return true;
    const rows = (Array.isArray(data) ? data : data ? [data] : []) as Array<
      { metadata?: { phone?: string } | null; is_dismissed?: boolean | null }
    >;
    const jaAberto = rows.some((alert) =>
      alert.is_dismissed !== true && alert.metadata?.phone === row.phone
    );
    if (jaAberto) return false;

    const masked = maskPhone(row.phone) ?? "numero invalido";
    const { error } = await client
      .from("alerts")
      .insert({
        type: "DRIVER_OPT_OUT",
        severity: "WARNING",
        title: "Motorista pediu para sair da mensageria",
        message:
          `O motorista do telefone ${masked} pediu descadastro por resposta. ` +
          `Ele nao recebe mais aviso automatico: fale por telefone.`,
        order_id: row.orderId,
        driver_id: row.driverId,
        metadata: {
          source: "inbound_optout",
          reason: "optout",
          phone: row.phone,
          message_id: row.messageId,
          text: row.text.slice(0, 200),
        },
      });
    return !!error;
  } catch {
    return true;
  }
}

/**
 * Convite ao operador. So `motorista_recusou` vira alerta da tabela `alerts`:
 * problema ja tem linha em `driver_incidents` (que a operacao ve na tela de
 * incidentes) e texto livre vive no inbox do pedido — duplicar enche o painel.
 */
const BADGE_ALERT_TYPES: Record<string, { type: string; severity: string; title: string }> = {
  motorista_recusou: {
    type: "DRIVER_NO_CONFIRMATION",
    severity: "WARNING",
    title: "Motorista recusou o pedido",
  },
  // Etapa 115: o motorista escreveu algo que o robo nao entende. Alguem precisa
  // ler e responder; o inbox sozinho nao avisa ninguem.
  texto_livre: {
    type: "OPERATOR_ATTENTION",
    severity: "INFO",
    title: "Mensagem do motorista aguardando operador",
  },
};

async function applyMetadata(
  client: LedgerClient,
  row: InboundRow,
  effect: Extract<InboundEffect, { kind: "order_metadata" }>,
  now: string,
): Promise<{ ok: boolean; reason?: string }> {
  if (!row.orderId) return { ok: false, reason: "sem_pedido" };
  const { data, error } = await client
    .from("lalamove_orders")
    .select("metadata")
    .eq("id", row.orderId)
    .maybeSingle();
  if (error) return { ok: false, reason: "leitura_falhou: " + error.message };
  const current = ((data as { metadata?: Record<string, unknown> } | null)?.metadata) ?? {};
  // Carimbo e "primeira vez": nao reescrevemos o que ja aconteceu.
  if (current[effect.key]) return { ok: true, reason: "ja_carimbado" };
  const { error: writeError } = await client
    .from("lalamove_orders")
    .update({ metadata: { ...current, [effect.key]: now } })
    .eq("id", row.orderId);
  if (writeError) return { ok: false, reason: "update_falhou: " + writeError.message };
  return { ok: true };
}

/**
 * Etapa 110: motivo em texto no pedido. `applyMetadata` carimba a hora do
 * acontecimento (`@now`), entao nao serve: aqui o valor e a propria explicacao
 * do motorista e a primeira continua valendo.
 */
async function applyNote(
  client: LedgerClient,
  row: InboundRow,
  key: string,
  value: string,
): Promise<{ ok: boolean; reason?: string }> {
  if (!row.orderId) return { ok: false, reason: "sem_pedido" };
  const { data, error } = await client
    .from("lalamove_orders")
    .select("metadata")
    .eq("id", row.orderId)
    .maybeSingle();
  if (error) return { ok: false, reason: "leitura_falhou: " + error.message };
  const current = ((data as { metadata?: Record<string, unknown> } | null)?.metadata) ?? {};
  if (current[key]) return { ok: true, reason: "ja_registrado" };
  const { error: writeError } = await client
    .from("lalamove_orders")
    .update({ metadata: { ...current, [key]: value } })
    .eq("id", row.orderId);
  if (writeError) return { ok: false, reason: "update_falhou: " + writeError.message };
  return { ok: true };
}

async function applyEffect(
  client: LedgerClient,
  row: InboundRow,
  effect: InboundEffect,
  now: string,
): Promise<{ applied?: string; skipped?: { reason: string; effect: string }; failed?: { reason: string; effect: string } }> {
  switch (effect.kind) {
    case "optout": {
      if (!row.phone) return { skipped: { reason: "sem_telefone", effect: "optout" } };
      const { error } = await client
        .from("notification_optouts")
        .insert({ phone: row.phone, reason: "resposta do motorista: " + row.text });
      // Telefone ja descadastrado e sucesso: o estado desejado vale.
      if (error && !isUniqueViolation(error)) {
        return { failed: { reason: "insert_falhou: " + error.message, effect: "optout" } };
      }
      // Etapas 92/117: o opt-out corta o canal automatico, entao a operacao tem
      // de saber na hora que so o telefone resolve. Best-effort como o resto:
      // o pedido de saida ja foi registrado e nao volta atras por causa do alerta.
      const alertFail = await openOptOutAlert(client, row);
      if (alertFail) {
        return {
          applied: "optout" + (error ? ":ja_estava" : ""),
          skipped: { reason: "alerta_falhou", effect: "optout_alert" },
        };
      }
      return { applied: "optout" + (error ? ":ja_estava" : "") };
    }

    case "incident": {
      if (!row.driverId) return { skipped: { reason: "sem_motorista", effect: "incident" } };
      const { error } = await client
        .from("driver_incidents")
        .insert({
          driver_id: row.driverId,
          order_id: row.orderId,
          type: effect.type,
          severity: effect.severity,
          description: row.text,
          reported_by: "whatsapp",
          metadata: { source: "inbound_reply", message_id: row.messageId },
        });
      if (error) return { failed: { reason: "insert_falhou: " + error.message, effect: "incident" } };
      const aplicado = "incident:" + effect.type;
      // Etapa 110: o motivo fica no pedido, nao so na descricao do incidente.
      if (!effect.motivo || !row.orderId) return { applied: aplicado };
      const motivo = await applyNote(
        client,
        row,
        "driver_problem_note",
        effect.motivo,
      );
      if (!motivo.ok) {
        return {
          applied: aplicado,
          failed: { reason: motivo.reason ?? "metadata_falhou", effect: "order_metadata:driver_problem_note" },
        };
      }
      // Carimbo repetido significa motivo original preservado, nao gravacao nova.
      return { applied: aplicado + (motivo.reason ? ":motivo_preservado" : ":com_motivo") };
    }

    case "order_note": {
      const result = await applyNote(client, row, effect.key, effect.value);
      if (!result.ok) {
        return { failed: { reason: result.reason ?? "metadata_falhou", effect: "order_note:" + effect.key } };
      }
      return { applied: "order_note:" + effect.key + (result.reason ? ":" + result.reason : "") };
    }

    case "order_metadata": {
      const result = await applyMetadata(client, row, effect, now);
      if (!result.ok) {
        return { failed: { reason: result.reason ?? "metadata_falhou", effect: "order_metadata:" + effect.key } };
      }
      return { applied: "order_metadata:" + effect.key + (result.reason ? ":" + result.reason : "") };
    }

    case "tracking_event": {
      if (!row.driverId) return { skipped: { reason: "sem_motorista", effect: "tracking_event:" + effect.eventType } };
      if (!row.position) return { skipped: { reason: "sem_posicao", effect: "tracking_event:" + effect.eventType } };
      const { error } = await client
        .from("tracking_events")
        .insert({
          order_id: row.orderId,
          driver_id: row.driverId,
          latitude: row.position.lat,
          longitude: row.position.lng,
          event_type: effect.eventType,
          metadata: { source: "inbound_reply", message_id: row.messageId },
        });
      if (error) return { failed: { reason: "insert_falhou: " + error.message, effect: "tracking_event:" + effect.eventType } };
      return { applied: "tracking_event:" + effect.eventType };
    }

    case "operator_badge": {
      const alert = BADGE_ALERT_TYPES[effect.reason];
      if (!alert) {
        // Sem tipo de alerta proprio: o aviso e a propria linha no inbox.
        return { skipped: { reason: "badge_no_inbox", effect: "operator_badge:" + effect.reason } };
      }
      const { error } = await client
        .from("alerts")
        .insert({
          type: alert.type,
          severity: alert.severity,
          title: alert.title,
          message: row.text,
          order_id: row.orderId,
          driver_id: row.driverId,
          metadata: { source: "inbound_reply", reason: effect.reason, message_id: row.messageId },
        });
      if (error) return { failed: { reason: "insert_falhou: " + error.message, effect: "operator_badge" } };
      return { applied: "alert:" + alert.type };
    }

    case "stop_proof": {
      // Item 36: `lalamove_stops` passou a ser populada na criacao do pedido, e
      // `stop_index` 0 e a coleta — as demais sao entrega. Com isso a foto tem
      // destino certo: POP (picked_up) para a coleta, POD (delivered) para a entrega.
      // Antes so o alerta era dispensado e a imagem se perdia.
      const { error: dismissError } = await client
        .from("alerts")
        .update({ is_dismissed: true })
        .eq("order_id", row.orderId)
        .eq("type", "MISSING_POD")
        .eq("is_dismissed", false);
      if (dismissError) return { failed: { reason: "update_falhou: " + dismissError.message, effect: "stop_proof" } };

      if (!row.mediaUrl && !effect.imageUrl) {
        return { skipped: { reason: "comprovante_sem_imagem", effect: "stop_proof" } };
      }

      const { data: paradaBruta, error: paradaErr } = await client
        .from("lalamove_stops")
        .select("id, stop_index")
        .eq("id", row.stopId)
        .maybeSingle();
      if (paradaErr) return { failed: { reason: "consulta_parada_falhou: " + paradaErr.message, effect: "stop_proof" } };

      const parada = paradaBruta as { id?: string; stop_index?: number } | null;
      const indice = typeof parada?.stop_index === "number" ? parada.stop_index : null;
      if (!parada?.id || indice === null) {
        // Sem a parada nao da para saber se a foto e coleta ou entrega: fica no inbox.
        return { skipped: { reason: "comprovante_sem_tipificacao", effect: "stop_proof" } };
      }

      const agora = new Date().toISOString();
      const prova = indice === 0
        ? { pop_status: "picked_up", pop_image_url: effect.imageUrl ?? row.mediaUrl, pop_picked_up_at: agora }
        : { pod_status: "delivered", pod_image_url: effect.imageUrl ?? row.mediaUrl, pod_delivered_at: agora };

      const { error: proofError } = await client.from("lalamove_stop_proofs").upsert({
        stop_id: parada.id,
        order_id: row.orderId,
        ...prova,
        raw_payload: { source: "inbound_reply", message_id: row.messageId, media_url: effect.imageUrl ?? row.mediaUrl },
      }, { onConflict: "stop_id" });
      if (proofError) return { failed: { reason: "comprovante_falhou: " + proofError.message, effect: "stop_proof" } };

      return { applied: `stop_proof:${indice === 0 ? "pop" : "pod"}#${indice}` };
    }
  }
}

/** Executa o plano na ordem dos efeitos. Nunca lanca. */
export async function executeInboundPlan(
  client: LedgerClient,
  plan: InboundPlan,
  row: InboundRow,
): Promise<ExecuteResult> {
  const result: ExecuteResult = { applied: [], skipped: [], failed: [] };
  const now = new Date().toISOString();

  for (const [index, effect] of plan.effects.entries()) {
    try {
      const outcome = await applyEffect(client, row, effect, now);
      if (outcome.applied) result.applied.push(outcome.applied);
      if (outcome.skipped) result.skipped.push(outcome.skipped);
      if (outcome.failed) result.failed.push(outcome.failed);
    } catch (error) {
      result.failed.push({
        reason: "excecao: " + (error instanceof Error ? error.message : String(error)),
        effect: `${effect.kind}#${index}`,
      });
    }
  }

  // Ultima resposta do motorista: alimenta o painel e o diagnostico de canal.
  if (row.driverId) {
    try {
      await client
        .from("drivers")
        .update({ last_reply_at: now })
        .eq("id", row.driverId);
    } catch {
      // best-effort: perder o carimbo nao invalida os efeitos acima
    }
  }

  return result;
}