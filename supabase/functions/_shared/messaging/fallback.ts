/**
 * Etapa 90 do plano de mensageria: fallback temporizado WhatsApp -> SMS.
 *
 * A regra de decisao ja existia (`shouldFallback` em `router.ts`); o que faltava
 * era a peca que agenda e a que executa. Este modulo guarda as partes puras
 * (montagem do job e limpeza do texto) para poderem ser testadas sem banco:
 * o agendamento roda no `notify-driver.ts` e a execucao no `job-worker`.
 */

import type { MessageChannel } from "./router.ts";

/** Prazo minimo aceito e o teto de sanidade do agendamento. */
export const MIN_FALLBACK_AFTER_MIN = 1;
export const MAX_FALLBACK_AFTER_MIN = 24 * 60;

export interface FallbackScheduleInput {
  /** Canal em que a mensagem realmente saiu. */
  sentChannel: MessageChannel | null;
  smsProvider: string;
  fallbackAfterMin: number;
  ledgerId: string | null;
  text: string | null | undefined;
}

/**
 * So agenda quando o SMS pode de fato sair. Com `sms_provider = none` (estado
 * de producao hoje) o job nasceria condenado: o worker gastaria 3 tentativas
 * para descobrir que nao existe transporte.
 */
export function shouldScheduleFallback(input: FallbackScheduleInput): boolean {
  if (input.sentChannel !== "whatsapp") return false;
  if (input.smsProvider === "none") return false;
  if (!input.ledgerId) return false;
  if (!input.text || input.text.trim().length === 0) return false;
  return (
    input.fallbackAfterMin >= MIN_FALLBACK_AFTER_MIN &&
    input.fallbackAfterMin <= MAX_FALLBACK_AFTER_MIN
  );
}

/**
 * Marcação do WhatsApp (`*negrito*`, `~riscado~`, `_italico_`) chega literal no
 * SMS. O `_` so e removido quando delimita palavra inteira: link de
 * compartilhamento tem `_` no meio e viraria texto corrompido.
 */
export function smsFallbackText(text: string): string {
  return text
    .replace(/\*([^*\n]+)\*/g, "$1")
    .replace(/~([^~\n]+)~/g, "$1")
    .replace(/(^|\s)_([^_\n]+)_(?=\s|$|[.,!?;:])/g, "$1$2")
    .replace(/```([^`\n]+)```/g, "$1")
    .replace(/[ \t]+\n/g, "\n")
    .trim();
}

export interface FallbackJobParams {
  ledgerId: string;
  clientMessageId: string;
  orderId?: string | null;
  driverId: string;
  event: string;
  role: string;
  text: string;
  fallbackAfterMin: number;
  now: Date;
  /** AT-14: request-id a propagar para o job de fallback. */
  requestId?: string | null;
}

export interface FallbackJobRow {
  type: "message_fallback";
  payload: Record<string, unknown>;
  priority: number;
  max_attempts: number;
  dedup_key: string;
  next_retry_at: string;
  metadata: Record<string, unknown>;
}

/**
 * `dedup_key` por mensagem: repetir o mesmo evento (webhook duplicado) nao
 * agenda dois fallbacks. O texto vai no payload porque o ledger guarda apenas
 * `body_preview` (280 chars) — remontar pelo template exigiria re-renderizar o
 * catalogo inteiro dentro do worker.
 */
export function buildFallbackJob(params: FallbackJobParams): FallbackJobRow {
  const runAt = new Date(
    params.now.getTime() + params.fallbackAfterMin * 60_000,
  );
  return {
    type: "message_fallback",
    payload: {
      message_id: params.ledgerId,
      client_message_id: params.clientMessageId,
      order_id: params.orderId ?? null,
      driver_id: params.driverId,
      event: params.event,
      role: params.role,
      text: smsFallbackText(params.text),
    },
    priority: 4,
    max_attempts: 3,
    dedup_key: `message_fallback:${params.ledgerId}`,
    next_retry_at: runAt.toISOString(),
    metadata: {
      source: "notify-driver:fallback",
      after_min: params.fallbackAfterMin,
      scheduled_from: params.now.toISOString(),
      ...(params.requestId ? { request_id: params.requestId } : {}),
    },
  };
}