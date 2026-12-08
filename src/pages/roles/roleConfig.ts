import { Crown, UserCog, Users, Eye } from 'lucide-react';
import type { AppRole } from '@/hooks/usePermissions';

export const roleConfig: Record<
  AppRole,
  { icon: React.ElementType; color: string; label: string; description: string }
> = {
  admin: {
    icon: Crown,
    color: 'text-warning',
    label: 'Administrador',
    description: 'Acesso total ao sistema',
  },
  manager: {
    icon: UserCog,
    color: 'text-info',
    label: 'Gerente',
    description: 'Gerenciamento de operações',
  },
  operator: {
    icon: Users,
    color: 'text-success',
    label: 'Operador',
    description: 'Operações do dia-a-dia',
  },
  viewer: {
    icon: Eye,
    color: 'text-muted-foreground',
    label: 'Visualizador',
    description: 'Apenas visualização',
  },
};
