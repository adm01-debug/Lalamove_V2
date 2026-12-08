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

/**
 * Campo de dinheiro digitado da esquerda para a direita, em centavos
 * (etapa 138). O operador digita "5", "5,0", "5,00" e ve "R$ 5,00" — nao
 * precisa acertar a virgula. Devolver texto formatado tambem evita o
 * `type="number"`, que em teclado pt-BR trata virgula como valor invalido e
 * entrega campo vazio para o backend.
 */
export function maskBRLInput(raw: string): string {
  const digits = (raw || '').replace(/\D+/g, '').replace(/^0+(?=\d)/, '').slice(0, 9);
  if (!digits) return '';
  const centavos = digits.padStart(3, '0');
  const inteiros = centavos.slice(0, -2).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `R$ ${inteiros},${centavos.slice(-2)}`;
}

/** Volta o texto de `maskBRLInput` para numero puro (vazio = `''`). */
export function parseBRLInput(masked: string): string {
  const digits = (masked || '').replace(/\D+/g, '');
  if (!digits) return '';
  return (Number.parseInt(digits, 10) / 100).toFixed(2);
}
