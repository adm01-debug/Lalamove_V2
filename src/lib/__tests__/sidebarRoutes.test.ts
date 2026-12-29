import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROTAS_INTERNAS } from '@/routes/route-config';

/**
 * Etapa 49 — menu alinhado às rotas.
 * Todo item de menu aponta para uma rota cujo `requiredRole` é igual ou mais
 * restritivo que o do menu. Se o menu exibe um link para uma rota que exige um
 * papel maior, o operador/viewer veria um item que leva a `/unauthorized`.
 */

const SIDEBAR_PATH = 'src/components/layout/sidebar-config.ts';

const ROLE_LEVEL: Record<string, number> = { viewer: 1, operator: 2, manager: 3, admin: 4 };

function roleLevel(role: string | undefined | null): number {
  if (!role) return 0;
  return ROLE_LEVEL[role] ?? 0;
}

describe('menu do sidebar × rotas do App (etapa 49)', () => {
  it('todo item de menu aponta para uma rota existente no App', () => {
    // Item 458 (UX-002): as rotas do App.tsx saem de ROTAS_INTERNAS.
    const routePaths = ROTAS_INTERNAS.map((rota) => rota.path);

    // eslint-disable-next-line security/detect-non-literal-fs-filename -- caminho montado com join(process.cwd(), ...), nao vem de entrada externa
    const sidebar = readFileSync(join(process.cwd(), SIDEBAR_PATH), 'utf-8');
    const menuPaths = [...sidebar.matchAll(/path:\s*'([^']+)'/g)].map(m => m[1]);

    for (const menuPath of menuPaths) {
      expect(
        routePaths.includes(menuPath) ||
        routePaths.some(p => p.startsWith(menuPath) || menuPath.startsWith(p)),
        `Item de menu "${menuPath}" não tem rota correspondente no App`,
      ).toBe(true);
    }
  });

  it('itens de menu não exibem link para rota que exige papel maior (sem /unauthorized)', () => {
    // Item 458 (UX-002): path -> papel exigido pela guarda que o App.tsx aplica.
    const routeRoles: Record<string, string> = {};
    for (const rota of ROTAS_INTERNAS) routeRoles[rota.path] = rota.papel;

    // eslint-disable-next-line security/detect-non-literal-fs-filename -- caminho montado com join(process.cwd(), ...), nao vem de entrada externa
    const sidebar = readFileSync(join(process.cwd(), SIDEBAR_PATH), 'utf-8');

    // O bloco menuCategories, fatiado por categoria (para herdar o
    // requiredRole da categoria nos itens que não o declaram).
    const menuCatBlock = sidebar.match(/export const menuCategories[\s\S]*?\n\];/)?.[0] ?? '';
    // Cada categoria: { label, requiredRole? , items: [ ... ] }
    const categoryBlocks = [...menuCatBlock.matchAll(/\{\s*id:\s*'([^']+)'[\s\S]*?items:\s*\[([\s\S]*?)\]\s*\}/g)];

    for (const cat of categoryBlocks) {
      const catAttrs = cat[0].slice(0, cat[0].indexOf('items:'));
      const catRole = catAttrs.match(/requiredRole:\s*'([^']+)'/)?.[1];
      const itemsSrc = cat[2];

      const menuItems = [...itemsSrc.matchAll(/\{\s*id:\s*'[^']+'[\s\S]*?path:\s*'([^']+)'([\s\S]*?)\}/g)];
      for (const m of menuItems) {
        const menuPath = m[1];
        const itemAttrs = m[2];
        const itemRole = itemAttrs.match(/requiredRole:\s*'([^']+)'/)?.[1];
        const effectiveRole = itemRole ?? catRole;
        const routeRole = routeRoles[menuPath];

        // O menu é visível para todos. Se a rota exige qualquer papel acima de
        // viewer e o item (incluindo herança da categoria) não declara um papel
        // igual ou maior, um viewer/operator veria um link que redireciona para
        // /unauthorized. Etapa 257 (M-133): antes o limite era manager, então as
        // 7 rotas de operador passavam sem guarda.
        if (routeRole && roleLevel(routeRole) > ROLE_LEVEL.viewer) {
          expect(
            roleLevel(effectiveRole),
            `Item de menu "${menuPath}" exige rota "${routeRole}" mas o menu declara requiredRole "${effectiveRole || '(nenhum)'}" — vazaria /unauthorized`,
          ).toBeGreaterThanOrEqual(roleLevel(routeRole));
        }
      }
    }
  });
});
