import { ReactNode } from 'react';
import { usePermissions } from '@/hooks/usePermissions';
import { Lock } from 'lucide-react';

interface PermissionGateProps {
  children: ReactNode;
  permission?: string;
  fallback?: ReactNode;
  showLocked?: boolean;
}

export function PermissionGate({
  children,
  permission,
  fallback,
  showLocked = false,
}: PermissionGateProps) {
  const { hasPermission, isLoading } = usePermissions();

  if (isLoading) {
    return null;
  }

  // Check permission
  if (permission && !hasPermission(permission)) {
    if (showLocked) {
      return (
        <div className="flex items-center gap-2 p-3 rounded-lg bg-muted/50 border border-border/50">
          <Lock aria-hidden="true" className="h-4 w-4 text-muted-foreground" />
          <span className="text-sm text-muted-foreground">
            Você não tem permissão para acessar este recurso
          </span>
        </div>
      );
    }
    return <>{fallback}</> || null;
  }

  return <>{children}</>;
}
