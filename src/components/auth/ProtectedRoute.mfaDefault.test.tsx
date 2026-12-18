// Etapa 038 (A-022): MFA era aplicado por rota, e uma rota nova nascia SEM o
// segundo fator — uma sessao que parou no primeiro fator (so a senha) abria as
// 31 telas que nao declaravam a flag. O default passou a exigir MFA e as telas
// operacionais declaram `requireMFA={false}` explicitamente.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { ROTAS_INTERNAS } from '@/routes/route-config';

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
  // Item 458 (UX-002): o App.tsx monta as rotas de ROTAS_INTERNAS; cada uma
  // precisa declarar requireMFA true/false — o default do ProtectedRoute e exigir.
  it('toda rota interna declara requireMFA ou requireMFA={false}', () => {
    expect(ROTAS_INTERNAS.length).toBeGreaterThan(40);
    expect(ROTAS_INTERNAS.filter((r) => typeof r.requireMFA !== 'boolean')).toEqual([]);
  });

  it('as telas que concedem privilegio continuam sem a excecao', () => {
    for (const path of ['/roles', '/permissions', '/ip-whitelist', '/security', '/settings/messaging']) {
      const rota = ROTAS_INTERNAS.find((r) => r.path === path);
      expect(rota, path).toBeTruthy();
      expect(rota!.requireMFA, `${path} perdeu o MFA`).toBe(true);
    }
  });
});
