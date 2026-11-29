import type { AppRole } from '@/hooks/usePermissions';

// A chave composta precisa de um separador que não exista em UUID: com '-' o
// permission_id era cortado no primeiro bloco e o insert/delete ia com UUID inválido.
const SEPARADOR = '|';

export const chaveDe = (role: AppRole, permissionId: string) => `${role}${SEPARADOR}${permissionId}`;

export const lerChave = (key: string): { role: AppRole; permissionId: string } => {
  const posicao = key.indexOf(SEPARADOR);
  return {
    role: key.slice(0, posicao) as AppRole,
    permissionId: key.slice(posicao + SEPARADOR.length),
  };
};