import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Etapa 37 — rotas que concedem privilégio exigem o segundo fator.
 *
 * Quem tiver só a senha de um admin não pode abrir a tela que distribui
 * papéis, a lista de permissões, a whitelist de IP nem a aprovação de reset
 * de senha. Sem `requireMFA` essas telas abrem numa sessão que parou no aal1.
 *
 * O atributo tem que estar ATIVO: `requireMFA={false}` é MFA desligado e
 * passava pelo `toContain('requireMFA')` da versão anterior deste teste.
 */

const ROTAS_COM_PRIVILEGIO = [
  '/roles',
  '/permissions',
  '/ip-whitelist',
  '/geo-blocking',
  '/password-reset-approvals',
  '/security',
  '/rate-limiting',
  '/telemetria',
  '/lalamove-quota',
];

/** `requireMFA` nu ou `requireMFA={true}`; nunca `requireMFA={false}`. */
const MFA_ATIVO = /requireMFA(?!=\{false\})/;

function blocoDaRota(app: string, rota: string): string {
  const inicio = app.indexOf(`path="${rota}"`);
  if (inicio === -1) throw new Error(`rota ${rota} não existe em src/App.tsx`);
  const fim = app.indexOf('/>', inicio);
  return app.slice(inicio, fim === -1 ? undefined : fim);
}

describe('MFA nas rotas de privilégio (etapa 37)', () => {
  const app = readFileSync(join(process.cwd(), 'src/App.tsx'), 'utf-8');

  for (const rota of ROTAS_COM_PRIVILEGIO) {
    it(`${rota} declara requireMFA ativo`, () => {
      const bloco = blocoDaRota(app, rota);
      expect(bloco).toMatch(MFA_ATIVO);
      expect(bloco).toContain('requiredRole="admin"');
    });
  }

  it('toda rota admin exige MFA, para não sobrar brecha nova', () => {
    const semMfa = [...app.matchAll(/<Route[^>]*requiredRole="admin"[^>]*>/g)]
      .map(m => m[0])
      .filter(tag => !MFA_ATIVO.test(tag));
    expect(semMfa).toEqual([]);
  });
});
