import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const read = (p: string) => readFileSync(resolve(process.cwd(), p), 'utf8');

describe('etapa 269 — nota de motorista ausente é null nas duas telas', () => {
  it('Relatórios não inventa 5 para quem não foi avaliado nem engole nota 0', () => {
    const src = read('src/pages/reports/useReportData.ts');
    expect(src).toContain('rating: order.driver?.rating ?? null');
    expect(src).not.toContain('rating: order.driver?.rating || 5');
    expect(src).toMatch(/rating: number \| null;/);
  });

  it('Analytics não inventa 0 para quem não foi avaliado nem engole nota 0', () => {
    const src = read('src/hooks/useAnalyticsData.ts');
    expect(src).not.toContain('Number(d.rating) || 0');
    expect(src).toMatch(/rating: number \| null/);
    expect(src).toContain('d.rating === null || d.rating === undefined ? null : Number(d.rating)');
  });

  it('as duas telas mostram "—" em vez de quebrar em rating null', () => {
    const reports = read('src/pages/reports/ReportDriversTab.tsx');
    const analytics = read('src/pages/AnalyticsDashboardPage.tsx');
    expect(reports).toContain("driver.rating === null ? '—' : driver.rating.toFixed(1)");
    expect(analytics).toContain("d.rating === null ? '—' : d.rating.toFixed(1)");
  });
});