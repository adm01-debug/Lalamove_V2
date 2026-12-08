import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import type { AppRole, UserRole } from './usePermissions';
import { useAuth } from './useAuth';
import { isValidUserId as isUuid } from '@/lib/roleAssignment';
import { qk } from '@/lib/queryKeys';

export interface RoleWithUsers {
  role: AppRole;
  users: {
    id: string;
    user_id: string;
    assigned_at: string;
    expires_at: string | null;
    is_active: boolean;
    notes: string | null;
  }[];
  permissionsCount: number;
}

type UserRoleRow = UserRole & { email?: string | null };

/**
 * Etapa 014: a leitura da base inteira de papeis passa pela RPC
 * admin_list_user_roles (admin com MFA validada). A policy de SELECT de
 * user_roles so devolve o proprio papel ou admin, o que impedia o painel de
 * atribuir papel a quem ainda nao tem nenhum.
 */
async function listUserRoles(): Promise<UserRoleRow[]> {
  const { data, error } = await supabase.rpc('admin_list_user_roles');
  if (error) throw error;
  return (data ?? []) as UserRoleRow[];
}

export function useRole() {
  const queryClient = useQueryClient();
  const { user } = useAuth();

  // Buscar todos os usuários com roles
  const { data: allUserRoles, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['all-user-roles', user?.id],
    queryFn: listUserRoles,
  });

  // Agrupar por role
  const rolesSummary: RoleWithUsers[] = (['admin', 'manager', 'operator', 'viewer'] as const).map(role => ({
    role,
    users: allUserRoles?.filter(ur => ur.role === role) || [],
    permissionsCount: 0,
  }));

  // Buscar roles de um usuário específico
  const getUserRoles = async (userId: string): Promise<UserRole[]> => {
    const { data, error } = await supabase
      .from('user_roles')
      .select('assigned_at,assigned_by,created_at,expires_at,id,is_active,notes,role,updated_at,user_id')
      .eq('user_id', userId)
      .eq('is_active', true);
    
    if (error) throw error;
    return data as UserRole[];
  };

  // Criar/Atualizar role
  const updateUserRoleMutation = useMutation({
    mutationFn: async ({ 
      userId, 
      role, 
      action,
      notes,
      expiresAt 
    }: { 
      userId: string; 
      role: AppRole; 
      action: 'assign' | 'revoke';
      notes?: string;
      expiresAt?: string;
    }) => {
      // Etapa 014: escrita passa pelas RPCs com gate admin + MFA. Elas gravam
      // `assigned_by` (auditoria de quem concedeu) e enxergam usu?rio que ainda
      // n?o tem papel, o que a policy restrita de user_roles n?o permitia.
      if (action === 'assign') {
        const porUuid = isUuid(userId);
        const { data, error } = await supabase.rpc('admin_assign_user_role', {
          p_user_id: porUuid ? userId : null,
          p_role: role,
          p_notes: notes ?? null,
          p_expires_at: expiresAt ?? null,
          p_email: porUuid ? null : userId.trim(),
        });

        if (error) throw error;
        return data;
      } else {
        const { error } = await supabase.rpc('admin_revoke_user_role', {
          p_user_id: userId,
          p_role: role,
        });

        if (error) throw error;
      }
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: qk.allUserRoles.all() });
      queryClient.invalidateQueries({ queryKey: qk.userRoles.all() });
      toast.success(
        variables.action === 'assign' 
          ? `Role ${variables.role} atribuída com sucesso` 
          : `Role ${variables.role} revogada com sucesso`
      );
    },
    onError: (error: Error) => {
      toast.error(`Erro: ${error.message}`);
    },
  });

  // Buscar estatísticas de roles
  const { data: roleStats } = useQuery({
    queryKey: qk.roleStats.all(),
    queryFn: async () => {
      const { data: roles, error: rolesError } = await supabase
        .from('user_roles')
        .select('role, is_active')
        .eq('is_active', true);
      
      if (rolesError) throw rolesError;

      const stats = {
        admin: 0,
        manager: 0,
        operator: 0,
        viewer: 0,
        total: 0,
      };

      roles?.forEach(r => {
        const role = r.role as AppRole;
        if (stats[role] !== undefined) {
          stats[role]++;
          stats.total++;
        }
      });

      return stats;
    },
  });

  return {
    allUserRoles,
    rolesSummary,
    roleStats,
    isLoading,
    isError,
    error,
    refetch,
    getUserRoles,
    updateUserRole: updateUserRoleMutation.mutate,
    isUpdating: updateUserRoleMutation.isPending,
  };
}
