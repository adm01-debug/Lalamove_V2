import { useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import {
  ALIASES_DE_ROTA,
  breadcrumbDoPath,
  rotaPorPath,
  segmentoDePath,
  type RouteConfig,
} from '@/routes/route-config';

export interface RouteMeta {
  /** Path canonico (alias resolvido); `'/dashboard'` vira `'/'`. */
  path: string;
  rota?: RouteConfig;
  label: string;
  description: string;
  section?: string;
  /** Segmento usado nas tabelas indexadas por segmento (atalhos rapidos, recentes). */
  segmento: string;
}

/**
 * UX-011 (item 462): ponto unico que a interface consulta para saber "em que
 * tela estou". Antes cada consumidor refazia `pathname.split('/')` e caia no
 * pedaco cru da URL quando a rota aninhada nao tinha segmento no dicionario
 * (`/settings/uapi` mostrava "uapi" no breadcrumb mobile).
 */
export function rotaMetaDePath(pathname: string): RouteMeta {
  const path = ALIASES_DE_ROTA[pathname] ?? pathname;
  const rota = rotaPorPath(path);
  const segmento = rota ? segmentoDePath(rota.path) : segmentoDePath(path);
  return {
    path,
    rota,
    label: rota?.label ?? (segmento || 'Dashboard'),
    description: rota?.description ?? '',
    section: rota?.section,
    segmento,
  };
}

export function useRouteMeta(): RouteMeta {
  const { pathname } = useLocation();
  return useMemo(() => rotaMetaDePath(pathname), [pathname]);
}

/** Trilha ja resolvida (Home + cadeia de `parent`) para a tela atual. */
export function trilhaDoPath(pathname: string): RouteConfig[] {
  return breadcrumbDoPath(ALIASES_DE_ROTA[pathname] ?? pathname);
}