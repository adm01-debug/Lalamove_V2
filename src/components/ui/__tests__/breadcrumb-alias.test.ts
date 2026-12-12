import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { saveRecentPage, getRecentPages } from '../breadcrumb-config';

// UX-019: /dashboard e alias de /. Sem canonicalizar, o mesmo dashboard
// aparecia duas vezes em "recentes" e nos favoritos.

describe('recentes com alias de rota (UX-019)', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => localStorage.clear());

  it('grava o caminho canonico no lugar do alias', () => {
    saveRecentPage('/dashboard', 'Dashboard');
    const recentes = getRecentPages();
    expect(recentes.map((p) => p.path)).toEqual(['/']);
  });

  it('nao duplica a tela quando visita alias e canonica', () => {
    saveRecentPage('/dashboard', 'Dashboard');
    saveRecentPage('/', 'Dashboard');
    const doDashboard = getRecentPages().filter((p) => p.path === '/');
    expect(doDashboard).toHaveLength(1);
    expect(doDashboard[0].count).toBe(2);
  });
});
