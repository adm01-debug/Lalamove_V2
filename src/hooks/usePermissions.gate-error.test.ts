import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const src = readFileSync(join(process.cwd(), 'src/hooks/usePermissions.ts'), 'utf8');

/**
 * Etapa 179 / achado M-084. O gate de acesso le a query `user-roles`; com
 * `retry: 1` (default global em App.tsx) uma oscilacao de um segundo deixava a
 * query em erro sem recuperacao, e o ProtectedRoute mandava o operador para
 * /unauthorized. O retry sobe apenas nesta query — nao no cliente global, que
 * serviria ~80 hooks.
 */
describe('usePermissions — resiliencia da query que sustenta o gate de acesso', () => {
  function blocoDaQueryUserRoles() {
    const inicio = src.indexOf("queryKey: ['user-roles'");
    const fim = src.indexOf('// Buscar permissões do usuário');
    return src.slice(inicio, fim);
  }

  it('a query de papeis tenta mais de uma vez antes de desistir', () => {
    expect(blocoDaQueryUserRoles()).toMatch(/retry: [2-9]|retry: [1-9][0-9]/);
  });

  it('o hook expoe o erro da query de papeis para o gate diferenciar de negacao', () => {
    expect(src).toMatch(/isError: rolesError/);
    expect(src).toMatch(/rolesError: Boolean\(rolesError\)/);
  });

  it('o refetch manual inclui a query de papeis', () => {
    const retorno = src.slice(src.lastIndexOf('return {'));
    expect(retorno).toMatch(/refetchRoles\(\)/);
  });

  it('o retry NAO foi movido para o cliente global de queries', () => {
    const app = readFileSync(join(process.cwd(), 'src/App.tsx'), 'utf8');
    const cliente = app.slice(app.indexOf('makeQueryClient'), app.indexOf('export default'));
    expect(cliente).not.toMatch(/\n\s*retry: 3/);
  });
});
