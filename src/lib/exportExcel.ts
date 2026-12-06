/**
 * Export de planilha nativa (.xlsx). Modulo separado do `exportUtils` de
 * proposito: quem so exporta CSV/JSON nao paga o custo da lib de planilha,
 * e o chunk dela deixa de arrastar o helper de preload para o entry.
 */
export async function exportToExcel(
  sheets: { name: string; rows: Record<string, unknown>[] }[],
  filenameBase: string,
) {
  const XLSX = await import('@e965/xlsx/xlsx.mjs');
  const workbook = XLSX.utils.book_new();
  let added = 0;
  sheets.forEach((sheet) => {
    if (!sheet.rows.length) return;
    const worksheet = XLSX.utils.json_to_sheet(sheet.rows);
    // Larguras de coluna aproximadas com base no conteudo.
    const headers = Object.keys(sheet.rows[0]);
    worksheet['!cols'] = headers.map((h) => {
      const maxLen = sheet.rows.reduce((m, r) => {
        const v = r[h];
        const len = v === null || v === undefined ? 0 : String(v).length;
        return Math.max(m, len);
      }, h.length);
      return { wch: Math.min(Math.max(maxLen + 2, 10), 50) };
    });
    // Nome de aba do Excel: max. 31 caracteres, sem caracteres invalidos.
    const safeName = (sheet.name || `Planilha${added + 1}`).replace(/[\\/?*[\]:]/g, ' ').slice(0, 31);
    XLSX.utils.book_append_sheet(workbook, worksheet, safeName);
    added += 1;
  });
  if (added === 0) return;
  XLSX.writeFile(workbook, `${filenameBase}.xlsx`);
}
