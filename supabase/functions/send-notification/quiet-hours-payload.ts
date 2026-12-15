/**
 * Item 763 — o silêncio noturno empurrava o corpo validado inteiro para
 * `job_queue`, e o worker reenvia este mesmo endpoint como `service_role`.
 * Resultado: os `recipients` ad-hoc de um chamador comum voltavam autorizados
 * no reenvio (`index.ts:624`/`:752` só aceitam ad-hoc de service_role), então
 * qualquer conta logada mandava aviso para o número que quisesse, bastando ser
 * fora do horário.
 *
 * Quem não é serviço já não escolhe destinatário no caminho direto; aqui o
 * ad-hoc sai do payload do mesmo jeito. Escalonamento e `metadata.always_send`
 * não passam por este ponto.
 */
export function payloadDoReenvio(
  data: Record<string, unknown> | null | undefined,
  metadata: Record<string, unknown> | null | undefined,
  podeDestinarAdHoc: boolean,
): Record<string, unknown> {
  const corpo: Record<string, unknown> = {
    ...(data ?? {}),
    metadata: { ...(metadata ?? {}) },
  };
  if (podeDestinarAdHoc) return corpo;

  delete corpo.recipients;
  delete (corpo.metadata as Record<string, unknown>).recipients;
  return corpo;
}