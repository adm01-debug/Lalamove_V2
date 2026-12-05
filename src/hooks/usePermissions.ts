import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from './useAuth';
import { toast } from 'sonner';

/** A RPC recusa a escrita sem segundo fator; sem tradução o admin lê um erro de SQL. */
function traduzirErroPapel(mensagem: string): string {
  if (/aal2/i.test(mensagem)) {
    return 'sua conta precisa do segundo fator ativo. Ative "Verificação em duas etapas" no menu da conta e tente de novo.';
  }
  if (/42501|permission denied/i.test(mensagem)) {
    return 'sua conta não tem permissão de administrador para isso.';
  }
  return mensagem;
}

export type AppRole = 'admin' | 'manager' | 'operator' | 'viewer';

export interface Permission {
  id: string;
  name: string;
  description: string | null;
  module: string;
  action: string;
  created_at: string;
}

export interface UserRole {
  id: string;
  user_id: string;
  role: AppRole;
  assigned_by: string | null;
  assigned_at: string;
  expires_at: string | null;
  is_active: boolean;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface RolePermission {
  id: string;
  role: AppRole;
  permission_id: string;
  created_at: string;
}

export function usePermissions() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  // Buscar roles do usuário atual
  const { data: userRoles, isLoading: rolesLoading, isError: rolesError, refetch: refetchRoles } = useQuery({
    queryKey: ['user-roles', user?.id],
    queryFn: async () => {
      if (!user?.id) return [];
      const { data, error } = await supabase
        .from('user_roles')
        .select('*')
        .eq('user_id', user.id)
        .eq('is_active', true)
        // Mesmo predicado de `public.has_role()` (migration 20260712210653:12-14):
        // papel temporário vencido não vale nem no banco nem na interface.
        .or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`);

      if (error) throw error;
      return data as UserRole[];
    },
    enabled: !!user?.id,
    // Falhar aqui derruba o acesso; uma oscilacao de rede nao pode expulsar o operador
    retry: 3,
    retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 8000),
  });

  // Buscar permissões do usuário
  const { data: userPermissions, isLoading: permissionsLoading } = useQuery({
    queryKey: ['user-permissions', user?.id],
    queryFn: async () => {
      if (!user?.id) return [];
      const { data, error } = await supabase.rpc('get_user_permissions', {
        _user_id: user.id,
      });
      
      if (error) throw error;
      return data as { permission_name: string; module: string; action: string }[];
    },
    enabled: !!user?.id,
  });

  // Buscar todas as permissões do sistema
  const { data: allPermissions, isError: allPermissionsError, refetch: refetchAllPermissions } = useQuery({
    queryKey: ['all-permissions'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('permissions')
        .select('*')
        .order('module', { ascending: true });
      
      if (error) throw error;
      return data as Permission[];
    },
  });

  // Buscar permissões por role
  const { data: rolePermissions, isError: rolePermissionsError, refetch: refetchRolePermissions } = useQuery({
    queryKey: ['role-permissions'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('role_permissions')
        .select('*, permissions(*)');
      
      if (error) throw error;
      return data;
    },
  });

  // Verificar se usuário tem uma role específica
  const hasRole = (role: AppRole): boolean => {
    if (!userRoles) return false;
    return userRoles.some(r => r.role === role && r.is_active);
  };

  // Verificar se usuário tem uma permissão específica
  const hasPermission = (permissionName: string): boolean => {
    if (!userPermissions) return false;
    return userPermissions.some(p => p.permission_name === permissionName);
  };

  // Verificar se usuário pode executar uma ação em um módulo
  const canAccess = (module: string, action: string): boolean => {
    if (!userPermissions) return false;
    return userPermissions.some(p => p.module === module && p.action === action);
  };

  // Verificar se é admin
  const isAdmin = (): boolean => hasRole('admin');

  // Verificar se é manager ou superior
  const isManagerOrAbove = (): boolean => hasRole('admin') || hasRole('manager');

  // Atribuir role a usuário
  // Escrita por RPC, não direto em `user_roles`: as policies de INSERT/UPDATE/DELETE
  // dessa tabela exigem `has_role(admin) AND is_aal2()`, então o insert direto
  // falhava com 42501 para toda conta sem segundo fator. As RPCs `admin_*_user_role`
  // aplicam o mesmo gate e aceitam usuário que ainda não tem papel.
  const assignRoleMutation = useMutation({
    mutationFn: async ({ userId, role, notes }: { userId: string; role: AppRole; notes?: string }) => {
      const { data, error } = await supabase.rpc('admin_assign_user_role', {
        p_user_id: userId,
        p_role: role,
        p_notes: notes ?? null,
        p_expires_at: null,
        p_email: null,
      });

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['user-roles'] });
      queryClient.invalidateQueries({ queryKey: ['user-permissions'] });
      queryClient.invalidateQueries({ queryKey: ['role-permissions'] });
      toast.success('Role atribuída com sucesso');
    },
    onError: (error: Error) => {
      toast.error(`Erro ao atribuir role: ${traduzirErroPapel(error.message)}`);
    },
  });

  // Revogar role de usuário
  const revokeRoleMutation = useMutation({
    mutationFn: async ({ userId, role }: { userId: string; role: AppRole }) => {
      const { error } = await supabase.rpc('admin_revoke_user_role', {
        p_user_id: userId,
        p_role: role,
      });

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['user-roles'] });
      queryClient.invalidateQueries({ queryKey: ['user-permissions'] });
      queryClient.invalidateQueries({ queryKey: ['role-permissions'] });
      toast.success('Role revogada com sucesso');
    },
    onError: (error: Error) => {
      toast.error(`Erro ao revogar role: ${traduzirErroPapel(error.message)}`);
    },
  });

  return {
    userRoles,
    userPermissions,
    allPermissions,
    rolePermissions,
    isLoading: rolesLoading || permissionsLoading,
    // Sem isso a matriz de permissoes renderiza vazia quando a leitura falha.
    isError: Boolean(allPermissionsError || rolePermissionsError),
    // "nao consegui ler os papeis" e diferente de "nao tem permissao": o gate
    // de ProtectedRoute usa isto para mostrar falha, nao negacao.
    rolesError: Boolean(rolesError),
    refetch: async () => {
      await Promise.all([refetchRoles(), refetchAllPermissions(), refetchRolePermissions()]);
    },
    hasRole,
    hasPermission,
    canAccess,
    isAdmin,
    isManagerOrAbove,
    assignRole: assignRoleMutation.mutate,
    revokeRole: revokeRoleMutation.mutate,
  };
}
