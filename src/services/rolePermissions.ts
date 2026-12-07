import { supabase } from '@/integrations/supabase/client';
import type { AppRole } from '@/hooks/usePermissions';

export async function grantRolePermission(role: AppRole, permissionId: string): Promise<void> {
  const { error } = await supabase.from('role_permissions').insert({ role, permission_id: permissionId });
  if (error) throw error;
}

export async function revokeRolePermission(role: AppRole, permissionId: string): Promise<void> {
  const { error } = await supabase
    .from('role_permissions')
    .delete()
    .eq('role', role)
    .eq('permission_id', permissionId);
  if (error) throw error;
}
