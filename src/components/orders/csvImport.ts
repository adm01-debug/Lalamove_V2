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

/** Teto de tamanho do arquivo: 5 MB cobre com folga o limite de 500 IDs. */
export const CSV_MAX_BYTES = 5 * 1024 * 1024;

/** Tipo aceito. `application/vnd.ms-excel` vem de arquivo .csv no Windows. */
export const CSV_MIME_TIPOS = ['text/csv', 'text/plain', 'application/vnd.ms-excel'] as const;

export type ArquivoRejeitado = 'grande' | 'tipo' | null;

/**
 * Recusa antes de ler: arquivo acima do teto trava o navegador e o de tipo
 * errado (`.xls`, foto) nunca teria os IDs.
 */
export function validarArquivo(arquivo: { name: string; type: string; size: number }): ArquivoRejeitado {
  if (arquivo.size > CSV_MAX_BYTES) return 'grande';
  const ehCsv = /\.csv$/i.test(arquivo.name);
  const tipoOk = !arquivo.type || (CSV_MIME_TIPOS as readonly string[]).includes(arquivo.type);
  return ehCsv && tipoOk ? null : 'tipo';
}

export interface LinhaInvalida {
  /** Numero da linha no arquivo, contando o cabecalho (linha 2 = 1o dado). */
  linha: number;
  id: string;
  motivo: string;
}

/**
 * Pre-visualizacao antes de gastar consulta paga: lista as linhas cujo ID nao
 * serve. `linha` e 1-based incluindo o cabecalho, igual ao que o operador ve no
 * Excel — sem isso ele procura o erro na linha errada.
 */
export function linhasInvalidas(
  rows: Record<string, string>[],
  column: string,
  maxAmostra = 5,
): { invalidas: LinhaInvalida[]; quantidade: number } {
  const todas: LinhaInvalida[] = [];
  rows.forEach((row, i) => {
    const id = row[column]?.toString().trim() ?? '';
    const linha = i + 2;
    if (!id) todas.push({ linha, id: '', motivo: 'ID vazio' });
    else if (id.length > 5 && !looksLikeLalamoveId(id)) {
      todas.push({ linha, id, motivo: 'Não parece número de corrida' });
    }
  });
  return { invalidas: todas.slice(0, maxAmostra), quantidade: todas.length };
}
