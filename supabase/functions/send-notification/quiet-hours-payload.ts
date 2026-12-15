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

/**
 * O chamador comum tambem nao escolhe o *contato* do aviso: o reenvio volta
 * como service_role (`evaluate-driver` chama este endpoint assim), e ali
 * `metadata.recipients[0].name` alimenta o nome do contato enviado ao motorista
 * (`index.ts:596-604`). Sem limpar, um usuario logado mandava um aviso
 * legitimo com o texto do golpe (nome do contato falso) depois da janela.
 *
 * O contrato v2 diz que `metadata.recipients[0].name` e o nome do contato do
 * alerta; por isso o helper recebe o nome resolvido no servidor e o repoe. Se
 * nao houver nome de servidor, o campo sai.
 */
export function aplicarNomeDoContato(
  corpo: Record<string, unknown>,
  nomeDoServidor: string | null | undefined,
): Record<string, unknown> {
  const metadata = corpo.metadata;
  if (!metadata || typeof metadata !== "object") return corpo;
  const lista = (metadata as Record<string, unknown>).recipients;
  if (!Array.isArray(lista) || lista.length === 0) return corpo;

  const primeiro = lista[0];
  if (!primeiro || typeof primeiro !== "object") return corpo;

  const nome =
    typeof nomeDoServidor === "string" && nomeDoServidor.trim()
      ? nomeDoServidor.trim()
      : null;
  const restante = { ...(primeiro as Record<string, unknown>) };
  if (nome) restante.name = nome;
  else delete restante.name;

  (metadata as Record<string, unknown>).recipients = [
    restante,
    ...lista.slice(1),
  ];
  return corpo;
}
