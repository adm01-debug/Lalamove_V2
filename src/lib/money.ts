/**
 * Soma de dinheiro em centavos inteiros (etapa 124 / M-045).
 *
 * Somar `number` binario acumula erro: cem parcelas de 0,01 nao dao 1,00.
 * Converter cada parcela para centavos, somar inteiros e voltar resolve o
 * acumulo na origem - o relatorio financeiro passa a fechar com o extrato.
 */
export function cents(value: number): number {
  return Math.round(value * 100);
}

export function sumCents(values: ReadonlyArray<number | null | undefined>): number {
  let total = 0;
  for (const v of values) {
    if (typeof v === 'number' && Number.isFinite(v)) total += cents(v);
  }
  return total / 100;
}

/**
 * Moeda do total: a do grupo de maior valor, nao a do primeiro pedido.
 * Um pedido em USD nao deve rotular um total dominado por BRL.
 */
export function dominantCurrency(
  rows: ReadonlyArray<{ currency: string | null; cost: number | null | undefined }>,
  fallback = 'BRL',
): string {
  const porMoeda = new Map<string, number>();
  for (const r of rows) {
    if (!r.currency) continue;
    const valor = Math.abs(r.cost ?? 0);
    porMoeda.set(r.currency, (porMoeda.get(r.currency) ?? 0) + cents(valor));
  }
  let melhor = fallback;
  let maior = -1;
  for (const [moeda, total] of porMoeda) {
    if (total > maior) {
      maior = total;
      melhor = moeda;
    }
  }
  return melhor;
}
