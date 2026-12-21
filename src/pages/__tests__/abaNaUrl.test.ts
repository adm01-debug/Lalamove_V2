import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * UX-154: a aba aberta de cada tela com Tabs vive na URL (`?aba=`). Sem isso o
 * F5 e o link copiado sempre voltavam para a primeira aba.
 */
const PAGINAS = [
  'MessagingSettingsPage.tsx',
  'Bitrix24Page.tsx',
  'MapToolsPage.tsx',
  'ReportsPage.tsx',
  'RolesPage.tsx',
  'UserPreferencesPage.tsx',
  'ApprovalsPage.tsx',
  'RateLimitDashboardPage.tsx',
  'AdvancedReportsPage.tsx',
];

function fonte(pagina: string): string {
  return readFileSync(join(process.cwd(), 'src/pages', pagina), 'utf-8');
}

describe('aba na URL (UX-154)', () => {
  it.each(PAGINAS)('%s le a aba de ?aba=', (pagina) => {
    const s = fonte(pagina);
    expect(s).toContain("useSearchParamsState<string>('aba'");
    expect(s).toContain('value={aba}');
    expect(s).toContain('onValueChange={setAba}');
  });

  it.each(PAGINAS)('%s nao voltou a usar aba fixa', (pagina) => {
    expect(fonte(pagina)).not.toMatch(/<Tabs[^>]*defaultValue=/);
  });

  it('cada pagina declara os valores validos da propria aba', () => {
    for (const pagina of PAGINAS) {
      const s = fonte(pagina);
      const valores = /useSearchParamsState<string>\('aba', '[\w-]+', (\[[^\]]*\](?: as const)?|[A-Z_]+)\)/.exec(s);
      expect(valores, pagina).not.toBeNull();
      expect(valores?.[1], pagina).toBeTruthy();
    }
  });
});

/**
 * UX-151 (item 224): o filtro de periodo de Relatorios e Analytics vive na URL
 * (`?periodo=`). Antes ficava em useState: o link compartilhado abria em 7 dias.
 */
describe('periodo na URL (item 224)', () => {
  const TELAS = ['ReportsPage.tsx', 'AnalyticsDashboardPage.tsx'];

  it.each(TELAS)('%s le o periodo de ?periodo= com a lista da tela', (pagina) => {
    const s = fonte(pagina);
    expect(s).toContain("useSearchParamsState<string>('periodo'");
    expect(s).not.toMatch(/const \[period, setPeriod\] = useState/);
  });

  it.each(TELAS)('%s envia o periodo para o Select', (pagina) => {
    const s = fonte(pagina);
    expect(s).toContain('value={period}');
    expect(s).toContain('onValueChange={setPeriod}');
  });
});
