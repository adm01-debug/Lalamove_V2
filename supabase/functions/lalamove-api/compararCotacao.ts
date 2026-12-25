/**
 * Item AI-4.7r: cotacao comparativa v3 x UAPI.
 *
 * O operador so via o preco que a API v3 devolvia. Se a v3 estivesse cobrando
 * acima do que a conta aceita no app, isso aparecia apenas como reclamacao do
 * cliente, nunca como numero. Aqui as duas fontes sao pedidas do mesmo trecho e
 * a diferenca e calculada explicitamente.
 */

export interface CotacaoV3 {
  total?: string | number | null;
  currency?: string | null;
  quotationId?: string | null;
  [k: string]: unknown;
}

export interface CotacaoUapi {
  ret?: number;
  data?: unknown;
  msg?: string;
}

export interface ComparacaoDeCotacao {
  v3: { total: number | null; currency: string | null; quotationId: string | null };
  uapi: { total: number | null; currency: string | null; disponivel: boolean; motivo?: string };
  /** v3 - uapi, na moeda da cotacao. null quando alguma ponta faltou. */
  diferenca: number | null;
  /** Percentual que a v3 cobra acima (positivo) ou abaixo (negativo) da UAPI. */
  diferencaPercentual: number | null;
  /** true quando a v3 cobra mais caro que a UAPI alem da tolerancia de 1 centavo. */
  v3MaisCara: boolean;
}

/** Converte "R$ 1.234,56", "1234.56" e number para numero; devolve null se nao der. */
export function paraNumero(valor: unknown): number | null {
  if (typeof valor === 'number') return Number.isFinite(valor) ? valor : null;
  if (typeof valor !== 'string') return null;
  const limpo = valor.replace(/[^\d.,-]/g, '');
  if (!limpo) return null;
  // Formato pt-BR: ponto separa milhar, virgula separa centavo.
  const normalizado = limpo.includes(',')
    ? limpo.replace(/\./g, '').replace(',', '.')
    : limpo;
  const n = Number(normalizado);
  return Number.isFinite(n) ? n : null;
}

/** Extrai o total de uma resposta da UAPI (ret: 0 + data.total_*). */
function totalDaUapi(uapi: CotacaoUapi): { total: number | null; currency: string | null; motivo?: string } {
  if (uapi?.ret !== 0) {
    return { total: null, currency: null, motivo: uapi?.msg || ('ret ' + (uapi?.ret ?? '?')) };
  }
  const data = (uapi.data ?? {}) as Record<string, unknown>;
  // A UAPI devolve o preco em data.total ou data.price.total dependendo da
  // versao da conta; os dois formatos sao aceitos.
  const preco = (data.price ?? {}) as Record<string, unknown>;
  const bruto = data.total ?? data.total_price ?? preco.total ?? preco.amount;
  const total = paraNumero(bruto);
  if (total === null) {
    return { total: null, currency: null, motivo: 'UAPI nao devolveu total' };
  }
  const currency = (data.currency ?? preco.currency ?? null) as string | null;
  return { total, currency };
}

export function compararCotacoes(v3: CotacaoV3, uapi: CotacaoUapi): ComparacaoDeCotacao {
  const totalV3 = paraNumero(v3?.total);
  const { total: totalUapi, currency: moedaUapi, motivo } = totalDaUapi(uapi);
  const diferenca = totalV3 !== null && totalUapi !== null
    ? Number((totalV3 - totalUapi).toFixed(2))
    : null;
  const diferencaPercentual = diferenca !== null && totalUapi !== null && totalUapi !== 0
    ? Number(((diferenca / totalUapi) * 100).toFixed(2))
    : null;
  return {
    v3: {
      total: totalV3,
      currency: (v3?.currency ?? null) as string | null,
      quotationId: (v3?.quotationId ?? null) as string | null,
    },
    uapi: {
      total: totalUapi,
      currency: moedaUapi,
      disponivel: totalUapi !== null,
      ...(motivo && { motivo }),
    },
    diferenca,
    diferencaPercentual,
    v3MaisCara: diferenca !== null && diferenca > 0.01,
  };
}