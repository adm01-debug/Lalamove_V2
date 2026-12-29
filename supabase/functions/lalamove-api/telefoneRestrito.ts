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

/**
 * Mesma expressao de `mascarar_telefones` no banco. O detector de regex insegura
 * acusa o padrao por heuristica, mas nao ha alternancia aninhada nem repeticao
 * sobre grupo ambiguo: cada trecho tem tamanho fixo e o pior caso e linear.
 */
// eslint-disable-next-line security/detect-unsafe-regex
const TELEFONE_NO_TEXTO = /(?<!\d)(\+?55[\s.-]?)?\(?\d{2}\)?[\s.-]?9?[\s.-]?\d{4}[\s.-]?\d{4}(?!\d)/g;

// eslint-disable-next-line security/detect-non-literal-regexp
export const mascararTelefones = (texto: string) => texto.replace(TELEFONE_NO_TEXTO, TELEFONE_RESTRITO);

/**
 * Repoe, na ordem, os numeros guardados no lugar das mascaras do texto editado. `null`
 * quando ha mais mascaras que numeros: nao da para saber o que iria ali.
 */
export function reporTelefones(editado: string, guardado: string | null): string | null {
  const numeros = guardado?.match(TELEFONE_NO_TEXTO) ?? [];
  const partes = editado.split(TELEFONE_RESTRITO);
  if (partes.length - 1 > numeros.length) return null;
  return partes.reduce((texto, parte, i) => texto + numeros[i - 1] + parte);
}

/** Copia o valor trocando todo campo de telefone, e numero em observacao, pela mascara. */
export function ocultarTelefones(valor: unknown): unknown {
  if (Array.isArray(valor)) return valor.map(ocultarTelefones);
  if (!valor || typeof valor !== "object") return valor;
  return Object.fromEntries(
    Object.entries(valor).map(([chave, v]) => [
      chave,
      /phone/i.test(chave) && (typeof v === "string" || typeof v === "number") && v !== ""
        ? TELEFONE_RESTRITO
        : chave === "remarks" && typeof v === "string"
        ? mascararTelefones(v)
        : ocultarTelefones(v),
    ]),
  );
}

type Parada = Record<string, unknown>;

/**
 * Devolve as paradas com o numero guardado no lugar da mascara, no telefone e na
 * observacao. `null` quando falta algum numero: mandar a mascara a Lalamove seria recusado, e inventar, pior.
 */
export async function completarTelefones(
  paradas: Parada[],
  buscarGuardadas: () => Promise<
    { stop_index: number; stop_id: string | null; contact_phone: string | null; remarks: string | null }[]
  >,
): Promise<Parada[] | null> {
  const semTelefone = (p: Parada) => p.phone === TELEFONE_RESTRITO;
  const observacaoOculta = (p: Parada) => typeof p.remarks === "string" && p.remarks.includes(TELEFONE_RESTRITO);
  if (!paradas.some((p) => semTelefone(p) || observacaoOculta(p))) return paradas;
  const guardadas = await buscarGuardadas();
  const completas: Parada[] = [];
  for (const parada of paradas) {
    if (!semTelefone(parada) && !observacaoOculta(parada)) {
      completas.push(parada);
      continue;
    }
    const guardada = guardadas.find((g) => parada.stopId && g.stop_id === parada.stopId) ??
      guardadas.find((g) => g.stop_index === parada.stopIndex);
    const completa = { ...parada };
    if (semTelefone(parada)) {
      if (!guardada?.contact_phone) return null;
      completa.phone = guardada.contact_phone;
    }
    if (observacaoOculta(parada)) {
      const texto = reporTelefones(parada.remarks as string, guardada?.remarks ?? null);
      if (texto === null) return null;
      completa.remarks = texto;
    }
    completas.push(completa);
  }
  return completas;
}
