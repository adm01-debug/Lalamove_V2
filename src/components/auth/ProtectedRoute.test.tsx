import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import type { AppRole } from '@/lib/roles';

const mockUseAuth = vi.fn();
const mockUsePermissions = vi.fn();
const mockUseMFA = vi.fn();

vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => mockUseAuth(),
}));
vi.mock('@/hooks/usePermissions', () => ({
  usePermissions: () => mockUsePermissions(),
}));
vi.mock('@/hooks/useMFA', () => ({
  useMFA: () => mockUseMFA(),
}));

function renderRoute(requireMFA = true, guards: { requiredRole?: AppRole; requiredPermission?: string } = {}) {
  return render(
    <MemoryRouter initialEntries={['/protected']}>
      <Routes>
        <Route
          path="/protected"
          element={
            <ProtectedRoute requireMFA={requireMFA} {...guards}>
              <div data-testid="child">conteudo protegido</div>
            </ProtectedRoute>
          }
        />
        <Route path="/mfa-verify" element={<div data-testid="mfa-verify">mfa verify</div>} />
        <Route path="/mfa-enroll" element={<div data-testid="mfa-enroll">mfa enroll</div>} />
        <Route path="/dashboard" element={<div data-testid="dashboard">dashboard</div>} />
        <Route path="/auth" element={<div data-testid="auth">auth</div>} />
        <Route path="/unauthorized" element={<div data-testid="unauthorized">unauthorized</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('ProtectedRoute', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseAuth.mockReturnValue({ user: { id: 'user-1' }, loading: false });
    mockUsePermissions.mockReturnValue({
      hasRole: vi.fn().mockReturnValue(true),
      hasPermission: vi.fn().mockReturnValue(true),
      isLoading: false,
    });
    mockUseMFA.mockReturnValue({
      needsMFAVerification: false,
      loadingFactors: false,
      loadingAAL: false,
    });
  });

  it('não renderiza o filho enquanto o AAL está carregando (loadingAAL true)', () => {
    mockUseMFA.mockReturnValue({
      needsMFAVerification: false,
      loadingFactors: false,
      loadingAAL: true,
    });
    renderRoute();
    expect(screen.queryByTestId('child')).toBeNull();
    expect(screen.getByText(/Verificando autenticação/)).toBeTruthy();
  });

  it('renderiza o filho quando tudo carrega e não exige verificação MFA', () => {
    renderRoute();
    expect(screen.getByTestId('child')).toBeTruthy();
  });

  it('redireciona para /mfa-verify quando requireMFA e needsMFAVerification', () => {
    mockUseMFA.mockReturnValue({
      needsMFAVerification: true,
      loadingFactors: false,
      loadingAAL: false,
    });
    renderRoute();
    expect(screen.getByTestId('mfa-verify')).toBeTruthy();
  });

  it('redireciona para /mfa-enroll quando requireMFA e sem fator verificado', () => {
    mockUseMFA.mockReturnValue({
      needsMFAVerification: false,
      needsMFAEnrollment: true,
      loadingFactors: false,
      loadingAAL: false,
    });
    renderRoute();
    expect(screen.getByTestId('mfa-enroll')).toBeTruthy();
  });

  // Etapa 037: as telas de privilegio passam a exigir o segundo fator. Nenhum
  // admin tem fator cadastrado hoje, e um redirect seco para /mfa-enroll
  // prenderia a conta (inclusive para desligar o que quebrou), entao o admin
  // ve a oferta de ativar com saida para o dashboard.
  it('admin sem fator ve a oferta de ativar em vez de ser preso no enroll', () => {
    mockUsePermissions.mockReturnValue({
      hasRole: (role: AppRole) => role === 'admin',
      hasPermission: vi.fn().mockReturnValue(true),
      isLoading: false,
    });
    mockUseMFA.mockReturnValue({
      needsMFAVerification: false,
      needsMFAEnrollment: true,
      loadingFactors: false,
      loadingAAL: false,
    });
    renderRoute(true, { requiredRole: 'admin' });
    expect(screen.queryByTestId('mfa-enroll')).toBeNull();
    expect(screen.getByText(/exige a autenticação em duas etapas/i)).toBeTruthy();
    expect(screen.getByText('Ativar duas etapas')).toBeTruthy();
  });

  it('admin sem fator pode adiar e segue para o dashboard', async () => {
    mockUsePermissions.mockReturnValue({
      hasRole: (role: AppRole) => role === 'admin',
      hasPermission: vi.fn().mockReturnValue(true),
      isLoading: false,
    });
    mockUseMFA.mockReturnValue({
      needsMFAVerification: false,
      needsMFAEnrollment: true,
      loadingFactors: false,
      loadingAAL: false,
    });
    renderRoute(true, { requiredRole: 'admin' });
    await act(async () => {
      screen.getByText('Agora não').click();
    });
    expect(screen.getByTestId('dashboard')).toBeTruthy();
    expect(screen.queryByTestId('child')).toBeNull();
  });

  // Etapa 133 (M-054): os dois ramos de negacao nunca eram executados - o helper nao
  // aceitava `requiredRole`/`requiredPermission` e `hasRole`/`hasPermission` eram
  // sempre true. Sem estes casos, quebrar o portao RBAC deixava a CI verde.
  describe('negacao de papel e permissao', () => {
    function comPapeis(papeis: AppRole[]) {
      mockUsePermissions.mockReturnValue({
        hasRole: (role: AppRole) => papeis.includes(role),
        hasPermission: vi.fn().mockReturnValue(true),
        isLoading: false,
      });
    }

    it('viewer nao abre tela que exige admin', () => {
      comPapeis(['viewer']);
      renderRoute(true, { requiredRole: 'admin' });
      expect(screen.getByTestId('unauthorized')).toBeTruthy();
      expect(screen.queryByTestId('child')).toBeNull();
    });

    it('usuario sem papel nenhum nao abre tela que exige operator', () => {
      comPapeis([]);
      renderRoute(true, { requiredRole: 'operator' });
      expect(screen.getByTestId('unauthorized')).toBeTruthy();
    });

    it('papel igual ao exigido libera a tela', () => {
      comPapeis(['operator']);
      renderRoute(true, { requiredRole: 'operator' });
      expect(screen.getByTestId('child')).toBeTruthy();
    });

    it('papel superior ao exigido libera a tela (hierarquia)', () => {
      comPapeis(['admin']);
      renderRoute(true, { requiredRole: 'viewer' });
      expect(screen.getByTestId('child')).toBeTruthy();
    });

    it('permissoes sem a permissao exigida vao para /unauthorized', () => {
      mockUsePermissions.mockReturnValue({
        hasRole: vi.fn().mockReturnValue(true),
        hasPermission: vi.fn().mockReturnValue(false),
        isLoading: false,
      });
      renderRoute(true, { requiredPermission: 'users.manage' });
      expect(screen.getByTestId('unauthorized')).toBeTruthy();
      expect(screen.queryByTestId('child')).toBeNull();
    });

    it('com a permissao exigida a tela abre', () => {
      renderRoute(true, { requiredPermission: 'users.manage' });
      expect(screen.getByTestId('child')).toBeTruthy();
    });
  });

  // Etapa 179 (M-084): falha na leitura de papeis nao e negacao de acesso. Antes,
  // uma oscilacao de rede mandava o operador para /unauthorized e ele ficava
  // preso ali ate recarregar a pagina inteira, achando que perdeu o acesso.
  describe('falha na leitura dos papeis', () => {
    function comFalhaDeLeitura() {
      const refetch = vi.fn().mockResolvedValue(undefined);
      mockUsePermissions.mockReturnValue({
        hasRole: vi.fn().mockReturnValue(false),
        hasPermission: vi.fn().mockReturnValue(false),
        isLoading: false,
        rolesError: true,
        refetch,
      });
      return refetch;
    }

    it('mostra falha com recuperacao em vez de mandar para /unauthorized', () => {
      comFalhaDeLeitura();
      renderRoute(true, { requiredRole: 'admin' });
      expect(screen.queryByTestId('unauthorized')).toBeNull();
      expect(screen.queryByTestId('child')).toBeNull();
      expect(screen.getByText(/Não foi possível verificar suas permissões agora/i)).toBeTruthy();
    });

    it('continua fechado por padrao: sem papeis lidos a tela protegida nao abre', () => {
      comFalhaDeLeitura();
      renderRoute(true, { requiredRole: 'admin' });
      expect(screen.queryByTestId('child')).toBeNull();
    });

    it('"Tentar novamente" chama o refetch das permissoes', () => {
      const refetch = comFalhaDeLeitura();
      renderRoute(true, { requiredRole: 'admin' });
      screen.getByText('Tentar novamente').click();
      expect(refetch).toHaveBeenCalledTimes(1);
    });

    it('sem erro de leitura a rota segue normal', () => {
      mockUsePermissions.mockReturnValue({
        hasRole: vi.fn().mockReturnValue(true),
        hasPermission: vi.fn().mockReturnValue(true),
        isLoading: false,
        rolesError: false,
        refetch: vi.fn(),
      });
      renderRoute(true, { requiredRole: 'admin' });
      expect(screen.getByTestId('child')).toBeTruthy();
    });
  });

  // Etapa 181 (M-086): "nao consegui ler o nivel de autenticacao" era tratado como
  // "nao precisa de segundo fator" — as telas que exigem AAL2 abriam sem MFA.
  describe('falha na consulta de nivel de autenticacao (MFA)', () => {
    it('bloqueia a tela exigida quando a verificacao de MFA falha', () => {
      mockUseMFA.mockReturnValue({
        needsMFAVerification: false,
        needsMFAEnrollment: false,
        loadingFactors: false,
        loadingAAL: false,
        mfaCheckFailed: true,
        refetchMFA: vi.fn(),
      });
      renderRoute(true);
      expect(screen.queryByTestId('child')).toBeNull();
      expect(screen.getByText(/Não foi possível verificar seu segundo fator/i)).toBeTruthy();
    });

    it('"Tentar novamente" refaz a consulta de MFA', () => {
      const refetchMFA = vi.fn().mockResolvedValue(undefined);
      mockUseMFA.mockReturnValue({
        needsMFAVerification: false,
        needsMFAEnrollment: false,
        loadingFactors: false,
        loadingAAL: false,
        mfaCheckFailed: true,
        refetchMFA,
      });
      renderRoute(true);
      screen.getByText('Tentar novamente').click();
      expect(refetchMFA).toHaveBeenCalledTimes(1);
    });

    it('rota sem exigencia de MFA nao e afetada pela falha da consulta', () => {
      mockUseMFA.mockReturnValue({
        needsMFAVerification: false,
        needsMFAEnrollment: false,
        loadingFactors: false,
        loadingAAL: false,
        mfaCheckFailed: true,
        refetchMFA: vi.fn(),
      });
      renderRoute(false);
      expect(screen.getByTestId('child')).toBeTruthy();
    });

    it('verificacao de MFA saudavel segue o fluxo normal', () => {
      mockUseMFA.mockReturnValue({
        needsMFAVerification: false,
        needsMFAEnrollment: false,
        loadingFactors: false,
        loadingAAL: false,
        mfaCheckFailed: false,
        refetchMFA: vi.fn(),
      });
      renderRoute(true);
      expect(screen.getByTestId('child')).toBeTruthy();
    });
  });
});
