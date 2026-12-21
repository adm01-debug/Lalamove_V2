/**
 * AT-14 (item 189) - request-id como fio condutor da mensagem ao motorista.
 *
 * O id nasce no clique do operador (`lalamove-api` recebe `x-request-id` do
 * front) ou no recebimento de um webhook da Lalamove (que nao manda o header).
 * A partir dali ele viaja: webhook/lalamove-api -> `job_queue.metadata` ->
 * `job-worker` -> `send-notification` -> log de cada envio, e volta no header
 * de resposta para o operador casar tela e log.
 */

export const REQUEST_ID_HEADER = "x-request-id";

/**
 * UUID aceito como veio (o mesmo formato que o `lalamove-api` manda como
 * `Request-ID` a Lalamove). Qualquer outra coisa e descartada para nao virar
 * vetor de injecao em log.
 */
export function acceptRequestId(raw: string | null | undefined): string | undefined {
  if (!raw) return undefined;
  const v = raw.trim();
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v) ? v : undefined;
}

/** Id da requisicao: reaproveita o header valido ou gera UUID novo. */
export function requestIdFrom(req: Request): string {
  return acceptRequestId(req.headers.get(REQUEST_ID_HEADER)) ?? crypto.randomUUID();
}

/**
 * Id para o job da fila: o metadata e gravado pelo enfileirador; quando o job
 * veio de um trigger/cron sem metadata, `job:<uuid>` ainda identifica o
 * registro em `job_queue` (mesmo UUID que o banco usa para a linha).
 */
export function requestIdDoJob(metadata: unknown, jobId: string): string {
  const md = metadata && typeof metadata === "object"
    ? (metadata as Record<string, unknown>)
    : {};
  return acceptRequestId(typeof md.request_id === "string" ? md.request_id : null) ??
    acceptRequestId(jobId) ??
    `job:${jobId}`;
}

/** Cabecalho a passar para a edge seguinte (fetch ou `functions.invoke`). */
export function headersComRequestId(requestId: string | undefined): Record<string, string> {
  return requestId ? { [REQUEST_ID_HEADER]: requestId } : {};
}
