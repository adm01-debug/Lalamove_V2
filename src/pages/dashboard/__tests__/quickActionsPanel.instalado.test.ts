import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * Item 740: o `QuickActionsPanel` existia, era exportado pelo
 * `DashboardHeroSection` e nunca era renderizado — atalho de tela morto.
 * O teste garante que ele continua ligado no dashboard e carregado por chunk
 * proprio (nao volta ao grafo estatico do entry).
 */
const dashboard = readFileSync(
  resolve(process.cwd(), 'src/pages/DashboardRedesigned.tsx'),
  'utf8',
);
const lazy = readFileSync(resolve(process.cwd(), 'src/pages/dashboard/lazyComponents.ts'), 'utf8');

describe('item 740 — acoes rapidas no dashboard', () => {
  it('o painel e renderizado com os contadores reais', () => {
    expect(dashboard).toContain('<QuickActionsPanel');
    expect(dashboard).toContain('pendingApprovals={displayStats.pendingApprovals}');
    expect(dashboard).toContain('activeAlerts={displayStats.alertsCount}');
  });

  it('entra por lazyWithRetry, nao por import estatico', () => {
    expect(lazy).toContain("import('@/components/dashboard/DashboardQuickActions')");
    expect(dashboard).not.toMatch(/from '@\/components\/dashboard\/DashboardQuickActions'/u);
  });
});
