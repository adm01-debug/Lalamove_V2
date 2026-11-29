import { describe, it, expect } from 'vitest';
import { buildVisibleCategories, menuCategories, getRoleDisplayName, getRoleColor } from './sidebar-config';

/**
 * Etapa 135 (M-056): este teste importa o menu real. O arquivo antigo
 * (`src/__tests__/improvements-validation.test.tsx`) recriava a regra dentro do
 * teste, entao nenhuma mudanca no app o fazia falhar.
 */
const ids = (cats: ReturnType<typeof buildVisibleCategories>) => cats.flatMap((c) => c.items.map((i) => i.id));

describe('buildVisibleCategories', () => {
  it('admin enxerga todos os itens cadastrados', () => {
    const total = menuCategories.reduce((n, c) => n + c.items.length, 0);
    expect(ids(buildVisibleCategories('admin')).length).toBe(total);
  });

  it('viewer nao recebe item nem categoria que exige admin ou manager', () => {
    const visiveis = buildVisibleCategories('viewer');
    for (const cat of visiveis) {
      expect(cat.requiredRole, `categoria ${cat.id}`).toBeUndefined();
      for (const item of cat.items) expect(item.requiredRole, `item ${item.id}`).toBeUndefined();
    }
  });

  it('manager enxerga itens de manager e nao os de admin', () => {
    const visiveis = buildVisibleCategories('manager');
    const exigidos = new Set(visiveis.flatMap((c) => c.items.map((i) => i.requiredRole)).filter(Boolean));
    expect(exigidos.has('admin')).toBe(false);
  });

  it('categoria sem nenhum item visivel nao aparece', () => {
    for (const role of ['viewer', 'operator', 'manager', 'admin'] as const) {
      for (const cat of buildVisibleCategories(role)) {
        expect(cat.items.length, `${role} / ${cat.id}`).toBeGreaterThan(0);
      }
    }
  });

  it('papel nulo se comporta como o menos privilegiado', () => {
    expect(ids(buildVisibleCategories(null))).toEqual(ids(buildVisibleCategories('viewer')));
    expect(ids(buildVisibleCategories(undefined))).toEqual(ids(buildVisibleCategories('viewer')));
  });

  it('nivel maior contem o menor (hierarquia)', () => {
    const viewer = new Set(ids(buildVisibleCategories('viewer')));
    const manager = new Set(ids(buildVisibleCategories('manager')));
    for (const id of viewer) expect(manager.has(id), id).toBe(true);
  });
});

describe('rotulos de papel', () => {
  it('todo papel conhecido tem nome de exibicao', () => {
    for (const role of ['admin', 'manager', 'operator', 'viewer'] as const) {
      expect(getRoleDisplayName(role)).toBeTruthy();
    }
  });

  it('todo papel conhecido tem cor', () => {
    for (const role of ['admin', 'manager', 'operator', 'viewer'] as const) {
      expect(getRoleColor(role)).toMatch(/^#|^(bg|text)-/);
    }
  });
});
