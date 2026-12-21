import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { getFavoritePages, getRecentPages } from '../breadcrumb-config';

// Item 618: favorito/recente de tela que nao existe mais nao pode aparecer no
// menu da trilha — clicava e levava a rota inexistente.

const CHAVE_FAV = 'smart-breadcrumbs-favorites';
const CHAVE_REC = 'smart-breadcrumbs-recent';

describe('atalhos validados contra a config de rotas (item 618)', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => localStorage.clear());

  it('mantem favorito de rota existente e descarta rota removida', () => {
    localStorage.setItem(
      CHAVE_FAV,
      JSON.stringify([
        { path: '/orders', label: 'Pedidos', addedAt: new Date().toISOString() },
        { path: '/tela-que-nao-existe', label: 'Fantasma', addedAt: new Date().toISOString() },
      ]),
    );
    expect(getFavoritePages().map((p) => p.path)).toEqual(['/orders']);
  });

  it('descarta recente de rota inexistente e mantem a rota valida', () => {
    localStorage.setItem(
      CHAVE_REC,
      JSON.stringify([
        { path: '/settings', label: 'Configurações', visitedAt: new Date().toISOString(), count: 1 },
        { path: '/rota-antiga', label: 'Antiga', visitedAt: new Date().toISOString(), count: 1 },
      ]),
    );
    expect(getRecentPages().map((p) => p.path)).toEqual(['/settings']);
  });

  it('JSON que nao e lista ou item sem path nao quebra a leitura', () => {
    localStorage.setItem(CHAVE_FAV, JSON.stringify({ path: '/orders' }));
    expect(getFavoritePages()).toEqual([]);
    localStorage.setItem(CHAVE_FAV, JSON.stringify([null, 3, { label: 'sem path' }]));
    expect(getFavoritePages()).toEqual([]);
  });
});
