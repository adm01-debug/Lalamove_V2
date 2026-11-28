/**
 * Fonte de verdade única para papéis e hierarquia de acesso (item 48).
 *
 * Todas as camadas (roteamento, sidebar, gates de permissão) leem daqui para não
 * divergirem a ordem dos papéis. `roleHierarchy` é a ordem numérica usada nas
 * comparações "admin > manager > operator > viewer".
 */
export type AppRole = 'admin' | 'manager' | 'operator' | 'viewer';

export const ROLE_ORDER: AppRole[] = ['viewer', 'operator', 'manager', 'admin'];

export const roleHierarchy: Record<AppRole, number> = {
  viewer: 1,
  operator: 2,
  manager: 3,
  admin: 4,
};

/** Retorna o nível de um papel (0 para papéis desconhecidos/nulos). */
export function roleLevel(role: string | null | undefined): number {
  if (!role) return 0;
  return roleHierarchy[role as AppRole] ?? 0;
}

/** `true` se `role` atende (ou supera) o nível de `required`. */
export function meetsRole(role: string | null | undefined, required?: AppRole): boolean {
  if (!required) return true;
  return roleLevel(role) >= roleHierarchy[required];
}

type RoleRow = { role: AppRole; is_active: boolean; expires_at?: string | null };

/**
 * `true` se o papel ainda vale. Espelha o predicado de `public.has_role()`
 * (migration 20260712210653:12-14): `is_active` e sem `expires_at` no passado.
 * A consulta já filtra no banco; esta checagem cobre o que veio do cache.
 */
function isRoleCurrent(r: RoleRow, now: number): boolean {
  if (!r.is_active) return false;
  if (!r.expires_at) return true;
  return new Date(r.expires_at).getTime() > now;
}

/** Retorna o papel de maior nível entre os roles vigentes do usuário (null se nenhum). */
export function getHighestRole(roles: RoleRow[] | null | undefined): AppRole | null {
  if (!roles) return null;
  const now = Date.now();
  let highest: AppRole | null = null;
  let highestLevel = 0;
  for (const r of roles) {
    if (!isRoleCurrent(r, now)) continue;
    const level = roleHierarchy[r.role] ?? 0;
    if (level > highestLevel) { highestLevel = level; highest = r.role; }
  }
  return highest;
}

/** `true` se o usuário tem o papel exato `role` vigente (ex.: `hasRole('admin')`). */
export function hasRole(userRoles: RoleRow[] | null | undefined, role: AppRole): boolean {
  if (!userRoles) return false;
  const now = Date.now();
  return userRoles.some(r => r.role === role && isRoleCurrent(r, now));
}

export function getRoleDisplayName(role: string | null | undefined) {
  switch (role) {
    case 'admin': return 'Administrador';
    case 'manager': return 'Gerente';
    case 'operator': return 'Operador';
    case 'viewer': return 'Visualizador';
    default: return 'Membro';
  }
}

export function getRoleColor(role: string | null | undefined) {
  switch (role) {
    case 'admin': return 'text-primary';
    case 'manager': return 'text-amber-500';
    case 'operator': return 'text-info';
    default: return 'text-muted-foreground';
  }
}
