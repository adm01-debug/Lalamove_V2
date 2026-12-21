import type { ElementType } from 'react';
import type { AppRole } from '@/lib/roles';
import { menuCategories } from './sidebar-config';

export interface MoreMenuItem {
  id: string;
  label: string;
  requiredRole?: AppRole;
  icon: ElementType;
  path: string;
  category: string;
}

// Etapa 258 (M-134): o drawer mobile tinha a sua propria tabela de itens e
// mostrava Aprovacoes, Webhooks, Regras de Risco e Configuracoes para todo
// mundo. Agora `requiredRole` de cada item vem da fonte unica
// (sidebar-config), por path, e a lista so e montada depois do filtro de papel.
const roleByPath: Record<string, AppRole | undefined> = (() => {
  const map: Record<string, AppRole | undefined> = {};
  for (const category of menuCategories) {
    for (const item of category.items) {
      const role = item.requiredRole ?? category.requiredRole;
      if (role) map[item.path] = role;
    }
  }
  return map;
})();

export const requiredRoleFor = (path: string, fallback?: AppRole): AppRole | undefined =>
  roleByPath[path] ?? fallback;

/**
 * UX-007 (item 138): a gaveta "Mais" tinha tabela propria e escondia 12 telas do
 * menu (Operacoes Lalamove, Contatos, Mapa ao Vivo...). Agora ela e derivada da
 * fonte unica: tudo que esta no `sidebar-config` entra, com o rotulo, o icone e o
 * papel de la — nova tela no menu aparece no celular sem tocar neste arquivo.
 */
export const moreMenuItems: MoreMenuItem[] = menuCategories.flatMap((category) =>
  category.items.map((item) => ({
    id: item.id,
    label: item.label,
    icon: item.icon,
    path: item.path,
    category: category.label,
    requiredRole: requiredRoleFor(item.path, item.requiredRole ?? category.requiredRole),
  })),
);
