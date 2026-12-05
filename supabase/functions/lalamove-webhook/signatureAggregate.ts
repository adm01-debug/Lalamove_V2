// Etapa 050: o webhook gravava uma linha em `webhook_events` POR TENTATIVA
// recusada, antes de o remetente provar qualquer coisa. Qualquer um na
// internet enchia a tabela com service_role, no custo do dono, e escondia
// evento real no meio do lixo.
//
// Aqui a recusa anonima deixa de virar linha: vira contador por (event_type,
// janela). Uma unica linha agregada por janela de janela 1 h guarda quantas
// recusas houve, os motivos e uma amostra do payload. O motivo detalhado
// continua em `logger.warn` a cada request.
//
// O alerta operacional NAO se perde: o trigger
// `trg_notify_webhook_security_event` dispara no INSERT e
// `notify_webhook_security_event()` ja deduplica por 15 min via
// `claim_alert_notification`. Agregar numa janela de 1 h mantem a primeira
// recusa alertando na hora — so as repeticoes deixam de gerar linha/ruido.
//
// Por que nao `rate_limit_logs`: ela nao serve ao proposito. `ip_address` e
// NOT NULL e `x-forwarded-for` e escolhido pelo cliente, entao qualquer
// contador por IP e burlavel (registro do revisor na etapa 050). O ganho real
// vem de nao escrever por request, que e o que este modulo faz.

/** Janela do agregado. Uma linha por (event_type, janela). */
export const AGGREGATE_WINDOW_MS = 60 * 60 * 1000;

/** Quantos motivos distintos e quantas amostras cabem na linha agregada. */
const MAX_REASONS = 10;
const MAX_SAMPLES = 3;
const MAX_SAMPLE_CHARS = 300;

/** Inicio da janela a que `now` pertence, alinhado em multiplos exatos da janela. */
export function windowStart(now: number, windowMs: number = AGGREGATE_WINDOW_MS): string {
  return new Date(Math.floor(now / windowMs) * windowMs).toISOString();
}

/** Janela anterior a de `now` — e onde a contagem acumulada e relida. */
export function previousWindowStart(now: number, windowMs: number = AGGREGATE_WINDOW_MS): string {
  return new Date(Math.floor(now / windowMs) * windowMs - windowMs).toISOString();
}

export interface AggregateRow {
  event_type: string;
  raw_payload: Record<string, unknown>;
  error_message: string | null;
  processed: boolean;
}

/**
 * Monta a linha agregada a partir da anterior (se existir) e da nova recusa.
 * Puro: nao toca em banco, por isso da para testar a regra inteira sem stub.
 */
export function buildAggregatePayload(
  previous: AggregateRow | null,
  rejection: { eventType: string; reason: string; body: string; signature: string | null },
): AggregateRow {
  const prior = previous?.raw_payload ?? {};
  const priorCount = Number(prior.count ?? 0);
  const priorReasons = Array.isArray(prior.reasons) ? (prior.reasons as string[]) : [];
  const priorSamples = Array.isArray(prior.samples) ? (prior.samples as unknown[]) : [];

  const reasons = priorReasons.includes(rejection.reason)
    ? priorReasons
    : [...priorReasons, rejection.reason].slice(0, MAX_REASONS);

  // Amostra e so evidencia; limitada em quantidade e tamanho para a linha nao
  // crescer sem limite (o problema de custo que esta etapa resolve).
  const samples = priorSamples.length >= MAX_SAMPLES
    ? priorSamples
    : [
        ...priorSamples,
        {
          reason: rejection.reason,
          signature: rejection.signature,
          body: rejection.body.substring(0, MAX_SAMPLE_CHARS),
        },
      ];

  return {
    event_type: rejection.eventType,
    processed: true,
    error_message: `${priorCount + 1} recusa(s) nesta janela · ultimo motivo: ${rejection.reason}`,
    raw_payload: {
      aggregated: true,
      window_start: prior.window_start ?? null,
      count: priorCount + 1,
      reasons,
      samples,
      last_seen_at: new Date().toISOString(),
    },
  };
}