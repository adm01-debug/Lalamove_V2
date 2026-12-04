// Etapa 038 (A-022): MFA era aplicado por rota, e uma rota nova nascia SEM o
// segundo fator — uma sessao que parou no primeiro fator (so a senha) abria as
// 31 telas que nao declaravam a flag. O default passou a exigir MFA e as telas
// operacionais declaram `requireMFA={false}` explicitamente.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';

const mfa = {
  needsMFAEnrollment: false,
  needsMFAVerification: true,
  isLoading: false,
  mfaCheckFailed: false,
  isMFAEnabled: true,
};

vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ hasRole: () => true, hasPermission: () => true, isLoading: false, user: { id: 'u1' } }),
}));
vi.mock('@/hooks/usePermissions', () => ({
  usePermissions: () => ({ hasPermission: () => true }),
}));
vi.mock('@/hooks/useMFA', () => ({ useMFA: () => mfa }));

// Sem `requireMFA`: e exatamente o caso de uma rota nova.
const renderRotaNova = () =>
  render(
    <MemoryRouter initialEntries={['/segredo']}>
      <Routes>
        <Route
          path="/segredo"
          element={
            <ProtectedRoute>
              <div>conteudo protegido</div>
            </ProtectedRoute>
          }
        />
        <Route path="/mfa-verify" element={<div>tela de verificação</div>} />
        <Route path="/mfa-enroll" element={<div>tela de cadastro</div>} />
      </Routes>
    </MemoryRouter>,
  );

const app = readFileSync(resolve(__dirname, '../../App.tsx'), 'utf8');

describe('etapa 038: ProtectedRoute exige MFA por padrão', () => {
  beforeEach(() => {
    mfa.needsMFAEnrollment = false;
    mfa.needsMFAVerification = true;
  });

  it('rota que nao declara a flag nao abre para quem parou no primeiro fator', () => {
    renderRotaNova();
    expect(screen.queryByText('conteudo protegido')).toBeNull();
    expect(screen.getByText('tela de verificação')).toBeTruthy();
  });

  it('quem ainda nao tem fator cai no cadastro, nao na verificacao', () => {
    mfa.needsMFAEnrollment = true;
    renderRotaNova();
    expect(screen.queryByText('conteudo protegido')).toBeNull();
    expect(screen.getByText('tela de cadastro')).toBeTruthy();
  });
});

describe('etapa 038: App.tsx nao tem rota sem decisao explicita', () => {
  it('toda <ProtectedRoute> declara requireMFA ou requireMFA={false}', () => {
    const tags = app.match(/<ProtectedRoute[^>]*>/g) ?? [];
    expect(tags.length).toBeGreaterThan(40);
    expect(tags.filter((t) => !t.includes('requireMFA'))).toEqual([]);
  });

  it('as telas que concedem privilegio continuam sem a excecao', () => {
    const rotas = app.match(/<Route path="[^"]+"[^\n]*?\/>/g) ?? [];
    for (const rota of ['/roles', '/permissions', '/ip-whitelist', '/security', '/settings/messaging']) {
      const tag = rotas.find((t) => t.includes(`path="${rota}"`) && t.includes('<ProtectedRoute'));
      expect(tag, rota).toBeTruthy();
      expect(tag!.includes('requireMFA={false}'), `${rota} perdeu o MFA`).toBe(false);
    }
  });
});
