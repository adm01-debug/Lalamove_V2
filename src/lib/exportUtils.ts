/**
 * Export utilities for CSV, JSON and PDF text download.
 * O Excel (.xlsx) vive em `./exportExcel` para que nenhuma tela que so faca
 * CSV carregue a lib de planilha.
 */

export function downloadFile(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Export array of objects to CSV file
 */
export function exportToCSV(data: Record<string, unknown>[], filenameBase: string) {
  if (data.length === 0) return;
  
  const headers = Object.keys(data[0]);
  const csvRows = [
    headers.join(','),
    ...data.map(row =>
      headers.map(h => {
        const val = row[h];
        const str = val === null || val === undefined ? '' : String(val);
        // Escape commas and quotes
        return str.includes(',') || str.includes('"') || str.includes('\n')
          ? `"${str.replace(/"/g, '""')}"`
          : str;
      }).join(',')
    ),
  ];
  
  // UTF-8 BOM for Excel compatibility
  const bom = '\uFEFF';
  downloadFile(bom + csvRows.join('\n'), `${filenameBase}.csv`, 'text/csv;charset=utf-8');
}

/**
 * Export data to JSON file
 */
export function exportToJSON(data: unknown, filenameBase: string) {
  const json = JSON.stringify(data, null, 2);
  downloadFile(json, `${filenameBase}.json`, 'application/json');
}

/**
 * Escapa texto vindo do banco antes de interpolar em HTML. O documento é
 * escrito numa janela `about:blank`, que herda a origem da aplicação e
 * portanto tem acesso ao localStorage onde fica a sessão.
 */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Export a simple text-based PDF-like report (HTML rendered as printable)
 */
export function exportToPDFText(
  report: {
    title: string;
    sections: { title: string; content: string }[];
  },
  filenameBase: string
) {
  const now = new Date().toLocaleString('pt-BR');
  const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <title>${escapeHtml(report.title)}</title>
  <style>
    body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 800px; margin: 40px auto; padding: 20px; color: #333; }
    h1 { color: #1a1a2e; border-bottom: 3px solid #4361ee; padding-bottom: 10px; }
    h2 { color: #4361ee; margin-top: 24px; }
    pre { background: #f5f5f5; padding: 12px; border-radius: 6px; white-space: pre-wrap; font-size: 13px; }
    .meta { color: #666; font-size: 12px; margin-bottom: 20px; }
    @media print { body { margin: 20px; } }
  </style>
</head>
<body>
  <h1>${escapeHtml(report.title)}</h1>
  <p class="meta">Gerado em: ${now}</p>
  ${report.sections.map(s => `<h2>${escapeHtml(s.title)}</h2><pre>${escapeHtml(s.content)}</pre>`).join('\n')}
</body>
</html>`;

  // Open in new window for printing as PDF
  const win = window.open('', '_blank');
  if (win) {
    win.document.write(html);
    win.document.close();
    // Small delay to ensure rendering before print dialog
    setTimeout(() => win.print(), 500);
  } else {
    // Fallback: download as HTML
    downloadFile(html, `${filenameBase}.html`, 'text/html');
  }
}
