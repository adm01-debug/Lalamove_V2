/**
 * Telefone nas respostas e nas edicoes do pedido. As telas leem o numero mascarado
 * abaixo de gerente; o servidor faz o mesmo com o que devolve da Lalamove e, na
 * edicao, troca a mascara intocada pelo numero guardado.
 */

/** Mesmo texto das visoes do banco e de `src/lib/telefoneRestrito.ts`. */
export const TELEFONE_RESTRITO = "***RESTRITO***";

/** Acoes cuja resposta traz pedido ou motorista da Lalamove. */
export const ACOES_COM_TELEFONE = new Set([
  "order",
  "get-order",
  "fetch-order",
  "edit-order",
  "change-driver",
  "priority-fee",
  "get-driver",
]);

/** Copia o valor trocando todo campo de telefone preenchido pela mascara. */
export function ocultarTelefones(valor: unknown): unknown {
  if (Array.isArray(valor)) return valor.map(ocultarTelefones);
  if (!valor || typeof valor !== "object") return valor;
  return Object.fromEntries(
    Object.entries(valor).map(([chave, v]) => [
      chave,
      /phone/i.test(chave) && (typeof v === "string" || typeof v === "number") && v !== ""
        ? TELEFONE_RESTRITO
        : ocultarTelefones(v),
    ]),
  );
}

type Parada = Record<string, unknown>;

/**
 * Devolve as paradas com o numero guardado no lugar da mascara. `null` quando falta
 * algum numero: mandar a mascara a Lalamove seria recusado, e inventar, pior.
 */
export async function completarTelefones(
  paradas: Parada[],
  buscarGuardadas: () => Promise<{ stop_index: number; stop_id: string | null; contact_phone: string | null }[]>,
): Promise<Parada[] | null> {
  if (!paradas.some((p) => p.phone === TELEFONE_RESTRITO)) return paradas;
  const guardadas = await buscarGuardadas();
  const completas: Parada[] = [];
  for (const parada of paradas) {
    if (parada.phone !== TELEFONE_RESTRITO) {
      completas.push(parada);
      continue;
    }
    const guardada = guardadas.find((g) => parada.stopId && g.stop_id === parada.stopId) ??
      guardadas.find((g) => g.stop_index === parada.stopIndex);
    if (!guardada?.contact_phone) return null;
    completas.push({ ...parada, phone: guardada.contact_phone });
  }
  return completas;
}
