import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, Loader2, RefreshCw, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/useAuth';
import { usePermissions } from '@/hooks/usePermissions';
import { useMFA } from '@/hooks/useMFA';
import { roleHierarchy, type AppRole } from '@/lib/roles';

interface ProtectedRouteProps {
  children: React.ReactNode;
  requiredRole?: AppRole;
  requiredPermission?: string;
  requireMFA?: boolean;
}

export function ProtectedRoute({ 
  children, 
  requiredRole, 
  requiredPermission,
  // Etapa 038 (A-022): o padrao passou a EXIGIR o segundo fator. Antes, uma
  // rota nova nascia sem MFA e a sessao que parou no primeiro fator entrava
  // normalmente; so 18 das 49 rotas tinham a flag. Quem deve ficar sem declara
  // `requireMFA={false}` explicitamente em App.tsx.
  requireMFA = true 
}: ProtectedRouteProps) {
  const { user, loading: authLoading } = useAuth();
  const {
    hasRole,
    hasPermission,
    isLoading: permissionsLoading,
    rolesError,
    refetch: refetchPermissions,
  } = usePermissions();
  const {
    needsMFAVerification,
    needsMFAEnrollment,
    loadingFactors,
    loadingAAL,
    mfaCheckFailed,
    refetchMFA,
  } = useMFA();
  const location = useLocation();
  const navigate = useNavigate();

  // Loading state
  if (authLoading || permissionsLoading || loadingFactors || loadingAAL) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <Loader2 aria-hidden="true" className="w-8 h-8 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground">Verificando autenticação...</p>
        </div>
      </div>
    );
  }

  // Nao consegui ler os papeis: fail-closed continua, mas com mensagem propria e
  // caminho de recuperacao — senao uma oscilacao de rede manda o operador para
  // /unauthorized e ele fica preso ali achando que perdeu o acesso.
  if (rolesError) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-4">
        <div className="flex max-w-sm flex-col items-center gap-3 text-center" role="alert">
          <AlertCircle aria-hidden="true" className="h-8 w-8 text-destructive" />
          <p className="text-sm font-medium text-destructive">
            Não foi possível verificar suas permissões agora.
          </p>
          <p className="text-xs text-muted-foreground">
            Isto é uma falha de leitura, não a perda do seu acesso. Tente novamente.
          </p>
          <Button variant="outline" size="sm" className="mt-1 gap-2" onClick={() => void refetchPermissions()}>
            <RefreshCw aria-hidden="true" className="h-3.5 w-3.5" />
            Tentar novamente
          </Button>
        </div>
      </div>
    );
  }

  // Not authenticated
  if (!user) {
    return <Navigate to="/auth" state={{ from: location }} replace />;
  }

  // Papel antes de MFA (etapa 60): quem nao tem o papel nunca chega aqui, entao
  // o convite para ativar o segundo fator aparece so para quem realmente
  // precisa dele — antes, um viewer em /roles via "ative duas etapas" em vez
  // de /unauthorized, e o teste de matriz acusava a rota como vazada.
  // Role check with hierarchy: admin > manager > operator > viewer.
  if (requiredRole) {
    const hasRequiredRole = (Object.keys(roleHierarchy) as AppRole[]).some(
      role => hasRole(role) && roleHierarchy[role] >= roleHierarchy[requiredRole],
    );

    if (!hasRequiredRole) {
      return (
        <Navigate
          to="/unauthorized"
          replace
          state={{ attemptedPath: location.pathname, requiredRole, requiredPermission }}
        />
      );
    }
  }

  // Permission check
  if (requiredPermission && !hasPermission(requiredPermission)) {
    return (
      <Navigate
        to="/unauthorized"
        replace
        state={{ attemptedPath: location.pathname, requiredRole, requiredPermission }}
      />
    );
  }

  // Consulta de nivel de autenticacao falhou: fail-closed. Sem isso, "nao sei"
  // virava "nao precisa" e a tela abria sem o segundo fator.
  if (requireMFA && mfaCheckFailed) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-4">
        <div className="flex max-w-sm flex-col items-center gap-3 text-center" role="alert">
          <AlertCircle aria-hidden="true" className="h-8 w-8 text-destructive" />
          <p className="text-sm font-medium text-destructive">
            Não foi possível verificar seu segundo fator de autenticação.
          </p>
          <p className="text-xs text-muted-foreground">
            Por segurança esta tela fica bloqueada até a verificação responder.
          </p>
          <Button variant="outline" size="sm" className="mt-1 gap-2" onClick={() => void refetchMFA()}>
            <RefreshCw aria-hidden="true" className="h-3.5 w-3.5" />
            Tentar novamente
          </Button>
        </div>
      </div>
    );
  }

  // MFA required but no verified factor -> must enroll first
  if (requireMFA && needsMFAEnrollment) {
    // Conta com papel administrativo: ativar o segundo fator é obrigatório para
    // as telas de privilégio. Sem a saída abaixo, todo admin sem fator (todos,
    // hoje) ficaria preso em /mfa-enroll — inclusive para desligar o que
    // quebrou. Ele pode adiar e continua com as telas operacionais.
    if (requiredRole === 'admin') {
      return (
        <div className="min-h-screen bg-background flex items-center justify-center px-4">
          <div className="flex max-w-md flex-col items-center gap-3 text-center">
            <ShieldCheck aria-hidden="true" className="h-8 w-8 text-primary" />
            <p className="text-sm font-medium">Este acesso exige a autenticação em duas etapas</p>
            <p className="text-xs text-muted-foreground">
              Telas que administram usuários, permissões, bloqueios e credenciais só abrem com o
              segundo fator. Ative agora com qualquer aplicativo autenticador (Google Authenticator,
              Authy, 1Password).
            </p>
            <div className="mt-1 flex flex-col gap-2 sm:flex-row">
              <Button className="gap-2" onClick={() => navigate('/mfa-enroll', { state: { from: location } })}>
                <ShieldCheck aria-hidden="true" className="h-4 w-4" />
                Ativar duas etapas
              </Button>
              <Button variant="outline" onClick={() => navigate('/dashboard', { replace: true })}>
                Agora não
              </Button>
            </div>
          </div>
        </div>
      );
    }
    return <Navigate to="/mfa-enroll" state={{ from: location }} replace />;
  }

  // MFA required but not verified
  if (requireMFA && needsMFAVerification) {
    return <Navigate to="/mfa-verify" state={{ from: location }} replace />;
  }

  return <>{children}</>;
}
