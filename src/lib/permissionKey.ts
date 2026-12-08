import type { AppRole } from '@/lib/roles';

/**
 * A-041: o permission_id é um UUID, que já contém '-'. A chave pendente usa '|'
 * como separador, senão o parse devolve só o primeiro bloco do UUID e o banco
 * recusa. Extraído da página para poder ser testado sem montar a tela.
 */
export function permissionKey(role: AppRole, permissionId: string): string {
  return `${role}|${permissionId}`;
}

export function parsePermissionKey(key: string): { role: AppRole; permissionId: string } | null {
  const idx = key.indexOf('|');
  if (idx <= 0) return null;
  const role = key.slice(0, idx) as AppRole;
  const permissionId = key.slice(idx + 1);
  if (!permissionId) return null;
  return { role, permissionId };
}
