/**
 * Etapas 129 e 141 do plano de mensageria: alerta operacional.
 *
 * O teto (Z5) ja corta o canal pago em `dispatch.ts`, mas quem opera nunca
 * ficava sabendo. Aqui a operacao e avisada antes (80 %) e no estouro (100 %),
 * junto com os outros tres sinais que o painel promete: canal de WhatsApp
 * configurado sem credencial, taxa de falha alta na ultima hora e mensagem
 * presa na fila.
 *
 * Toda decisao e funcao pura; a varredura so le e cria alerta. Falha de leitura
 * nunca vira alerta: sem dado, sem aviso (evita alarme falso de banco fora).
 */

import { loadMessagingSettings, type ReadClient } from "./registry.ts";
import { CHANNEL_STATES, type ChannelState } from "../../zapp-callback/payload.ts";

/** Cliente minimo: leitura do registry + escrita em `alerts`. */
export interface OpsClient {
  // deno-lint-ignore no-explicit-any
  from(table: string): any;
}

export const BUDGET_WARN_RATIO = 0.8;
export const FAILURE_RATE_THRESHOLD = 0.2;
export const FAILURE_RATE_MIN_SAMPLES = 5;
export const FAILURE_WINDOW_MIN = 60;
export const STUCK_CALLBACK_MIN = 15;

export type BudgetLevel = "ok" | "warn" | "exceeded";

/** Etapa 129: 80 % avisa, 100 % avisa mais forte (o corte ja acontece no dispatch). */
export function budgetLevel(usedCents: number, limitCents: number): BudgetLevel {
  if (!Number.isFinite(limitCents) || limitCents <= 0) return "ok";
  const used = Number.isFinite(usedCents) && usedCents > 0 ? usedCents : 0;
  if (used >= limitCents) return "exceeded";
  if (used >= limitCents * BUDGET_WARN_RATIO) return "warn";
  return "ok";
}

/**
 * Etapa 141: taxa de falha acima de 20 %. Piso de amostra para nao gritar com
 * uma mensagem so — 1 falha em 1 envio e 100 %, mas nao e tendencia.
 */
export function failureRate(
  total: number,
  failed: number,
  threshold: number = FAILURE_RATE_THRESHOLD,
  minSamples: number = FAILURE_RATE_MIN_SAMPLES,
): number | null {
  if (!Number.isFinite(total) || total < minSamples) return null;
  const bad = Number.isFinite(failed) && failed > 0 ? failed : 0;
  const rate = bad / total;
  return rate > threshold ? rate : null;
}

/** Primeiro dia do mes em UTC, no formato `date` que `messaging_usage.day` usa. */
export function monthStartDay(now: Date): string {
  const first = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  return first.toISOString().slice(0, 10);
}

export function monthKey(now: Date): string {
  return monthStartDay(now).slice(0, 7);
}

export interface OpsAlertsResult {
  /** Tipos criados nesta rodada. */
  created: string[];
  /** `null` quando a leitura falhou. */
  budget: BudgetLevel | null;
  failureRate: number | null;
  stuck: number | null;
  channelDown: boolean | null;
  /** Etapa 59: estado que o Zapp mandou por `channel.status` (null = sem aviso). */
  channelReported?: ChannelState | null;
}

type Severity = "INFO" | "WARNING" | "CRITICAL";

export interface OpsAlertDraft {
  type: string;
  severity: Severity;
  title: string;
  message: string;
  metadata: Record<string, unknown>;
  /** Preenchido por `raiseAlert` depois do INSERT — `send-notification` exige. */
  alertId?: string;
}

/**
 * Etapa 59: o ultimo aviso de instancia que o Zapp mandou. O Zapp so avisa * quando a conexao muda de estado, entao "down" de horas atras continua valendo
 * ate chegar o "connected".
 */
export interface ChannelStatusNotice {
  state: ChannelState;
  instance: string | null;
  occurredAt: string | null;
}

/** Janela em que um aviso antigo ainda e considerado atual (2 dias). */
export const CHANNEL_NOTICE_MAX_HOURS = 48;

/**
 * Le o ultimo `channel.status` gravado em `notification_messages` (etapa 59).
 *
 * O evento nao e uma mensagem, mas reusa o ledger: `event = 'channel.status'`,
 * `status = 'queued'` (nao casa com nenhum filtro de entrega) e o estado real
 * em `metadata.state`. Assim nao precisa de tabela nova nem de DDL.
 */
export async function readChannelStatusNotice(
  client: OpsClient,
  now: Date = new Date(),
  maxHours: number = CHANNEL_NOTICE_MAX_HOURS,
): Promise<ChannelStatusNotice | null> {
  try {
    const { data, error } = await client
      .from("notification_messages")
      .select("created_at,metadata")
      .eq("event", "channel.status")
      .eq("direction", "inbound")
      .order("created_at", { ascending: false })
      .limit(1);
    if (error || !Array.isArray(data) || data.length === 0) return null;
    const row = data[0] as { created_at?: unknown; metadata?: unknown };
    const occurredAt = typeof row.created_at === "string" ? row.created_at : null;
    if (!occurredAt) return null;
    if (minutesBetween(occurredAt, now) > maxHours * 60) return null;
    const meta = row.metadata && typeof row.metadata === "object"
      ? (row.metadata as Record<string, unknown>)
      : {};
    const state = String(meta.state ?? "");
    if (!(CHANNEL_STATES as readonly string[]).includes(state)) return null;
    return {
      state: state as ChannelState,
      instance: typeof meta.instance === "string" ? meta.instance : null,
      occurredAt,
    };
  } catch {
    return null;
  }
}

/** Texto do alerta conforme o estado que o Zapp reportou (etapa 59). */
export function channelNoticeAlert(notice: ChannelStatusNotice): OpsAlertDraft | null {
  if (notice.state === "connected") return null;
  const quando = notice.occurredAt ? new Date(notice.occurredAt).toISOString() : "agora";
  if (notice.state === "down") {
    return {
      type: "MESSAGING_CHANNEL_DOWN",
      severity: "CRITICAL",
      title: "WhatsApp da logistica caiu",
      message:
        `O Zapp reportou a instancia${notice.instance ? ` "${notice.instance}"` : ""} como desconectada ` +
        `(aviso de ${quando}). O motorista so recebe por SMS ate reconectar.`,
      metadata: { state: notice.state, instance: notice.instance, reported_at: quando },
    };
  }
  return {
    type: "MESSAGING_CHANNEL_DOWN",
    severity: "WARNING",
    title: "WhatsApp da logistica tentando reconectar",
    message:
      `O Zapp reportou a instancia${notice.instance ? ` "${notice.instance}"` : ""} como "conectando" ` +
      `(aviso de ${quando}). Se passar de alguns minutos, o canal esta instavel.`,
    metadata: { state: notice.state, instance: notice.instance, reported_at: quando },
  };
}

function envValue(key: string): string | null {
  try {
    const value = Deno.env.get(key);
    return value && value.trim() !== "" ? value.trim() : null;
  } catch {
    return null;
  }
}

async function hasOpenAlert(client: OpsClient, type: string, month: string | null): Promise<boolean> {
  try {
    let query = client.from("alerts").select("id").eq("type", type).eq("is_dismissed", false);
    if (month) query = query.eq("metadata->>month", month);
    const { data, error } = await query.limit(1);
    if (error) return true; // sem certeza de que ja existe: nao duplica
    return Array.isArray(data) && data.length > 0;
  } catch {
    return true;
  }
}

async function raiseAlert(
  client: OpsClient,
  draft: OpsAlertDraft,
  month: string | null,
  created: string[],
  onCreated: (draft: OpsAlertDraft) => Promise<void> = async () => {},
): Promise<void> {
  if (await hasOpenAlert(client, draft.type, month)) return;
  try {
    const { data, error } = await client.from("alerts").insert({
      type: draft.type,
      severity: draft.severity,
      title: draft.title,
      message: draft.message,
      metadata: draft.metadata,
    }).select("id").single();
    if (!error) {
      created.push(draft.type);
      // Depois do insert: se o alerta nao existe, nao ha o que avisar. Falha
      // aqui tambem nao derruba o cron — o aviso e efeito, nao a decisao.
      await onCreated({ ...draft, alertId: (data as { id?: string } | null)?.id });
    }
  } catch {
    // Alerta e aviso, nao efeito de negocio: falhar aqui nao pode derrubar o cron.
  }
}

async function monthCostCents(client: OpsClient, now: Date): Promise<number | null> {
  try {
    const { data, error } = await client
      .from("messaging_usage")
      .select("cost_cents")
      .gte("day", monthStartDay(now));
    if (error) return null;
    const rows = Array.isArray(data) ? data as Array<{ cost_cents?: unknown }> : [];
    return rows.reduce((sum, row) => {
      const value = Number(row.cost_cents);
      return sum + (Number.isFinite(value) && value > 0 ? value : 0);
    }, 0);
  } catch {
    return null;
  }
}

interface LedgerRow {
  status?: unknown;
  created_at?: unknown;
}

async function ledgerSince(client: OpsClient, sinceIso: string): Promise<LedgerRow[] | null> {
  try {
    const { data, error } = await client
      .from("notification_messages")
      .select("status, created_at")
      .eq("direction", "outbound")
      .gte("created_at", sinceIso)
      .limit(1000);
    if (error) return null;
    return Array.isArray(data) ? data as LedgerRow[] : null;
  } catch {
    return null;
  }
}

/** Status em que a mensagem ainda pode sair: presa aqui e fila morta. */
const PENDING_STATUSES = new Set(["queued"]);
/** Status de desfecho: `sent` conta como enviada, nao como falha. */
const SETTLED_STATUSES = new Set(["sent", "delivered", "read", "failed"]);

function minutesBetween(fromIso: string, now: Date): number {
  const at = Date.parse(fromIso);
  if (!Number.isFinite(at)) return 0;
  return Math.floor((now.getTime() - at) / 60_000);
}

export function stuckPending(rows: LedgerRow[], now: Date, minMinutes: number = STUCK_CALLBACK_MIN): number {
  let stuck = 0;
  for (const row of rows) {
    const status = String(row.status ?? "");
    if (!PENDING_STATUSES.has(status)) continue;
    const createdAt = String(row.created_at ?? "");
    if (minutesBetween(createdAt, now) >= minMinutes) stuck++;
  }
  return stuck;
}

export function settledFailureRate(rows: LedgerRow[], now: Date): { total: number; failed: number } {
  let total = 0;
  let failed = 0;
  for (const row of rows) {
    const status = String(row.status ?? "");
    if (!SETTLED_STATUSES.has(status)) continue;
    if (minutesBetween(String(row.created_at ?? ""), now) > FAILURE_WINDOW_MIN) continue;
    total++;
    if (status === "failed") failed++;
  }
  return { total, failed };
}

/**
 * Etapas 129/141: roda na varredura de `check-driver-alerts`.
 *
 * `ZAPP_API_URL`/`ZAPP_API_KEY` ausentes com provedor ligado e o caso real de
 * hoje (secret nunca cadastrado): o canal responde `null` e o motorista cai no
 * SMS sem ninguem saber. O alerta fecha esse buraco.
 */
export async function runMessagingOpsAlerts(
  client: OpsClient,
  now: Date = new Date(),
  readEnv: (key: string) => string | null = envValue,
  onCreated: (draft: OpsAlertDraft) => Promise<void> = async () => {},
): Promise<OpsAlertsResult> {
  const created: string[] = [];
  const month = monthKey(now);
  const settings = await loadMessagingSettings(client as unknown as ReadClient);

  const channelDown = settings.whatsappProvider !== "off" &&
    (!readEnv("ZAPP_API_URL") || !readEnv("ZAPP_API_KEY"));

  const usedCents = await monthCostCents(client, now);
  const budget = usedCents === null ? null : budgetLevel(usedCents, settings.monthlyBudgetCents);

  if (budget) {
    const level = {
      warn: {
        type: "MESSAGING_BUDGET_WARNING",
        severity: "WARNING" as Severity,
        title: "Mensageria em 80% do teto mensal",
        message:
          `O envio do mes chegou a ${Math.round((usedCents as number) / settings.monthlyBudgetCents * 100)}% do teto. ` +
          "Ao estourar, o SMS automatico para (etapa 129).",
      },
      exceeded: {
        type: "MESSAGING_BUDGET_EXCEEDED",
        severity: "CRITICAL" as Severity,
        title: "Teto mensal de mensageria estourado",
        message:
          "O teto do mes foi atingido: o SMS automatico esta bloqueado e so o canal gratuito continua (etapa 129).",
      },
      ok: null,
    }[budget];

    if (level) {
      await raiseAlert(
        client,
        { ...level, metadata: { month, used_cents: usedCents, limit_cents: settings.monthlyBudgetCents } },
        month,
        created,
        onCreated,
      );
    }
  }

  if (channelDown) {
    await raiseAlert(
      client,
      {
        type: "MESSAGING_CHANNEL_DOWN",
        severity: "WARNING",
        title: "WhatsApp marcado como ligado, sem credencial do Zapp",
        message:
          "messaging_settings.whatsapp_provider nao esta 'off', mas ZAPP_API_URL/ZAPP_API_KEY nao existem: " +
          "o canal devolve nulo e ninguem e avisado pelo WhatsApp.",
        metadata: { month, provider: settings.whatsappProvider },
      },
      month,
      created,
      onCreated,
    );
  }

  // Etapa 59: o Zapp avisa quando a instancia cai/volta. Vale so quando a
  // credencial existe — sem credencial o alerta de cima ja explica o canal.
  const notice = channelDown ? null : await readChannelStatusNotice(client, now);
  const noticeDraft = notice ? channelNoticeAlert(notice) : null;
  if (noticeDraft) {
    await raiseAlert(client, { ...noticeDraft, metadata: { ...noticeDraft.metadata, month } }, month, created, onCreated);
  }

  const sinceIso = new Date(now.getTime() - FAILURE_WINDOW_MIN * 60_000).toISOString();
  const rows = await ledgerSince(client, sinceIso);
  const counts = rows ? settledFailureRate(rows, now) : null;
  const rate = counts ? failureRate(counts.total, counts.failed) : null;
  const stuck = rows ? stuckPending(rows, now) : null;

  if (rate !== null && counts) {
    await raiseAlert(
      client,
      {
        type: "MESSAGING_FAILURE_RATE",
        severity: rate >= 0.5 ? "CRITICAL" : "WARNING",
        title: "Mais de 20% das mensagens falharam na ultima hora",
        message:
          `${counts.failed} de ${counts.total} mensagens falharam (${Math.round(rate * 100)}%) na ultima hora.`,
        metadata: { month, failed: counts.failed, total: counts.total, rate },
      },
      month,
      created,
      onCreated,
    );
  }

  if (stuck !== null && stuck > 0) {
    await raiseAlert(
      client,
      {
        type: "MESSAGING_CALLBACK_STUCK",
        severity: "WARNING",
        title: "Mensagem presa na fila",
        message:
          `${stuck} mensagem(ns) seguem em 'queued' ha mais de ${STUCK_CALLBACK_MIN} min: ` +
          "a fila de envio pode estar morta.",
        metadata: { month, stuck, window_min: STUCK_CALLBACK_MIN },
      },
      month,
      created,
      onCreated,
    );
  }

  return { created, budget, failureRate: rate, stuck, channelDown, channelReported: notice?.state ?? null };
}
