import Papa from 'papaparse';

/** Mesmo teto do importe de pedidos (item 153): acima disso, dividir o arquivo. */
export const IMPORT_MAX_ROWS = 500;
export const IMPORT_MAX_BYTES = 5 * 1024 * 1024;

export type LeituraCsv =
  { ok: true; headers: string[]; rows: Record<string, string>[] } | { ok: false; erro: string };

/** Minusculo, sem acento e sem espaco nas pontas — base para reconhecer colunas. */
export function normalizarCabecalho(cabecalho: string): string {
  return (cabecalho ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_');
}

/** Devolve o cabecalho original da primeira coluna que casa com um dos candidatos. */
export function acharColuna(headers: string[], candidatos: string[]): string | null {
  const normalizados = headers.map((h) => ({ original: h, norm: normalizarCabecalho(h) }));
  for (const candidato of candidatos) {
    const achado = normalizados.find((h) => h.norm === candidato);
    if (achado) return achado.original;
  }
  for (const candidato of candidatos) {
    const achado = normalizados.find((h) => h.norm.includes(candidato));
    if (achado) return achado.original;
  }
  return null;
}

export function lerCsv(arquivo: File): Promise<LeituraCsv> {
  if (arquivo.size > IMPORT_MAX_BYTES) {
    return Promise.resolve({
      ok: false,
      erro: `Arquivo acima de ${IMPORT_MAX_BYTES / 1024 / 1024} MB. Divida o CSV e importe em partes.`,
    });
  }
  return new Promise((resolve) => {
    Papa.parse(arquivo, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (h) => h.trim(),
      complete: (results) => {
        const headers = (results.meta.fields ?? []).filter((h) => h !== '');
        const rows = (results.data as Record<string, string>[]).filter((linha) =>
          Object.values(linha).some((valor) => String(valor ?? '').trim() !== ''),
        );
        if (headers.length === 0 || rows.length === 0) {
          resolve({ ok: false, erro: 'CSV vazio ou sem cabecalho.' });
          return;
        }
        if (rows.length > IMPORT_MAX_ROWS) {
          resolve({
            ok: false,
            erro: `Arquivo tem ${rows.length} linhas; o limite por importacao e ${IMPORT_MAX_ROWS}. Divida o CSV.`,
          });
          return;
        }
        resolve({ ok: true, headers, rows });
      },
      error: (err) => resolve({ ok: false, erro: err.message }),
    });
  });
}
