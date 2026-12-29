import { describe, it, expect } from 'vitest';
import { ROTAS_INTERNAS } from '@/routes/route-config';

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

describe('MFA nas rotas de privilégio (etapa 37)', () => {
  // Item 458 (UX-002): o App.tsx deriva cada rota de ROTAS_INTERNAS; a flag e o
  // papel sao lidos da tabela (fonte unica).
  for (const rota of ROTAS_COM_PRIVILEGIO) {
    it(`${rota} declara requireMFA ativo`, () => {
      const config = ROTAS_INTERNAS.find((r) => r.path === rota);
      expect(config, `${rota} não existe em ROTAS_INTERNAS`).toBeTruthy();
      expect(config!.requireMFA).toBe(true);
      expect(config!.papel).toBe('admin');
    });
  }

  it('toda rota admin exige MFA, para não sobrar brecha nova', () => {
    const admins = ROTAS_INTERNAS.filter((r) => r.papel === 'admin');
    expect(admins.length).toBeGreaterThan(0);
    const semMfa = admins.filter((r) => r.requireMFA !== true).map((r) => r.path);
    expect(semMfa).toEqual([]);
  });
});
