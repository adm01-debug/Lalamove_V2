/**
 * Regras da importacao de CSV do historico (etapa 158 / M-076).
 *
 * Cada ID enviado vira uma chamada paga a Lalamove, entao nada aqui adivinha
 * coluna: quando o cabecalho nao e reconhecido, o operador escolhe.
 */

/** Teto por importacao — acima disso o arquivo deve ser dividido. */
export const CSV_MAX_ROWS = 500;

/** Cabecalhos aceitos sem perguntar nada ao operador. */
export const ID_COLUMNS = [
  'orderId',
  'order_id',
  'OrderID',
  'ID',
  'id',
  'lalamove_id',
  'Número do Pedido',
  'Order Number',
] as const;

/**
 * O ID da Lalamove e numerico e longo, mas IDs internos do projeto podem nao ser
 * (`internal_order_id`). Serve para avisar, nunca para descartar em silencio.
 */
export function looksLikeLalamoveId(value: string): boolean {
  return /^\d{10,}$/.test(value);
}

/** Coluna reconhecida no cabecalho, ou null (nunca a primeira por fallback). */
export function detectIdColumn(headers: string[]): string | null {
  return headers.find(h => (ID_COLUMNS as readonly string[]).includes(h)) ?? null;
}

export interface ExtractedIds {
  ids: string[];
  /** Linhas validas antes do teto e da deduplicacao. */
  totalBeforeLimit: number;
  /** Quantos ficaram de fora pelo teto. */
  dropped: number;
  /** Quantos nao parecem numero de corrida (aviso, nao filtro). */
  offFormat: number;
}

/** Extrai os IDs da coluna escolhida pelo operador. Ponto unico da verdade. */
export function extractOrderIds(
  rows: Record<string, string>[],
  column: string,
  maxRows: number = CSV_MAX_ROWS,
): ExtractedIds {
  const raw = rows
    .map(row => row[column]?.toString().trim() ?? '')
    .filter(id => id.length > 5);
  const unique = [...new Set(raw)];
  const ids = unique.slice(0, maxRows);
  return {
    ids,
    totalBeforeLimit: unique.length,
    dropped: unique.length - ids.length,
    offFormat: ids.filter(id => !looksLikeLalamoveId(id)).length,
  };
}
