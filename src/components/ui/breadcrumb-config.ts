import { Clock, Star, ExternalLink } from "lucide-react";
import type React from "react";
import { ALIASES_DE_ROTA, rotaPorPath } from "@/routes/route-config";

export interface BreadcrumbItem {
  label: string;
  path: string;
  icon?: React.ComponentType<{ className?: string }>;
  section?: string;
  description?: string;
}

export interface RecentPage {
  path: string;
  label: string;
  visitedAt: Date;
  count: number;
}

export interface FavoritePage {
  path: string;
  label: string;
  addedAt: Date;
}

export { routeLabels, routeToSection } from '@/routes/route-config';

export const sectionConfig: Record<string, { label: string; color: string }> = {
  "Principal": { label: "Principal", color: "bg-primary/10 text-primary" },
  "Operações": { label: "Operações", color: "bg-success/10 text-success" },
  "Notificações": { label: "Notificações", color: "bg-warning/10 text-warning" },
  "Analytics": { label: "Analytics", color: "bg-accent/10 text-accent" },
  "Integrações": { label: "Integrações", color: "bg-info/10 text-info" },
  "Segurança": { label: "Segurança", color: "bg-destructive/10 text-destructive" },
  "Sistema": { label: "Sistema", color: "bg-muted text-muted-foreground" },
  "Mais": { label: "Mais", color: "bg-muted text-muted-foreground" },
};

export const pageQuickActions: Record<string, Array<{ label: string; path: string; icon: React.ComponentType<{ className?: string }> }>> = {
  "drivers": [{ label: "Aprovações Pendentes", path: "/approvals", icon: Clock }, { label: "Avaliações", path: "/evaluations", icon: Star }],
  "orders": [{ label: "Mapa ao Vivo", path: "/map", icon: ExternalLink }, { label: "Métricas", path: "/delivery-metrics", icon: ExternalLink }],
  "alerts": [{ label: "Configurar Alertas", path: "/alert-configurations", icon: ExternalLink }, { label: "Histórico", path: "/notification-history", icon: Clock }],
  "approvals": [{ label: "Motoristas", path: "/drivers", icon: ExternalLink }, { label: "Regras de Risco", path: "/risk-rules", icon: ExternalLink }],
};

/**
 * Item 616 (UX-045): o selo da secao so entra quando a trilha ainda nao disse a
 * mesma coisa. Se algum ancestral visivel ja e da mesma secao (ou a rota fica no
 * prefixo da secao, como `/alert-configurations` em `/alerts`), o selo e ruido.
 */
export function seloDeSecaoAgrega(secao: string | undefined, pathsDaTrilha: readonly string[]): boolean {
  if (!secao) return false;
  const sectionOf = (path: string) => rotaPorPath(ALIASES_DE_ROTA[path] ?? path)?.section;
  return !pathsDaTrilha.some(
    (path) => path !== '/' && (sectionOf(path) === secao || path.startsWith(`/${secao.toLowerCase()}`)),
  );
}

const RECENT_PAGES_KEY = "smart-breadcrumbs-recent";
const FAVORITE_PAGES_KEY = "smart-breadcrumbs-favorites";
const MAX_RECENT_PAGES = 5;

/**
 * Item 618: so devolve atalhos cuja rota ainda existe em `routeConfig` (aceita
 * o alias e valida o destino canonico). Favorito/recente de tela removida ou
 * renomeada deixava de existir na config mas continuava no localStorage.
 */
function atalhosComRotaValida<T extends { path: string }>(lista: unknown): T[] {
  if (!Array.isArray(lista)) return [];
  return (lista as T[]).filter(
    (p) => p !== null && typeof p === 'object' && typeof p.path === 'string' && Boolean(rotaPorPath(ALIASES_DE_ROTA[p.path] ?? p.path)),
  );
}

export function getRecentPages(): RecentPage[] {
  try { const stored = localStorage.getItem(RECENT_PAGES_KEY); return stored ? atalhosComRotaValida<RecentPage>(JSON.parse(stored)) : []; } catch { return []; }
}

export function saveRecentPage(path: string, label: string) {
  try {
    // UX-019: alias nao entra em recentes — senao a mesma tela aparece duas vezes.
    const canonical = ALIASES_DE_ROTA[path] ?? path;
    const recent = getRecentPages();
    const existente = recent.findIndex(p => (ALIASES_DE_ROTA[p.path] ?? p.path) === canonical);
    if (existente !== -1) { recent[existente].path = canonical; recent[existente].visitedAt = new Date(); recent[existente].count++; } else { recent.unshift({ path: canonical, label, visitedAt: new Date(), count: 1 }); }
    localStorage.setItem(RECENT_PAGES_KEY, JSON.stringify(recent.slice(0, MAX_RECENT_PAGES)));
  } catch {
    // Item 256: localStorage bloqueado/cota cheia — recentes sao preferencia local opcional.
  }
}

export function getFavoritePages(): FavoritePage[] {
  try { const stored = localStorage.getItem(FAVORITE_PAGES_KEY); return stored ? atalhosComRotaValida<FavoritePage>(JSON.parse(stored)) : []; } catch { return []; }
}

export function toggleFavoritePage(path: string, label: string): boolean {
  try {
    const favorites = getFavoritePages();
    const existing = favorites.findIndex(p => p.path === path);
    if (existing !== -1) { favorites.splice(existing, 1); localStorage.setItem(FAVORITE_PAGES_KEY, JSON.stringify(favorites)); return false; }
    else { favorites.push({ path, label, addedAt: new Date() }); localStorage.setItem(FAVORITE_PAGES_KEY, JSON.stringify(favorites)); return true; }
  } catch { return false; }
}

export function isFavorite(path: string): boolean {
  return getFavoritePages().some(p => p.path === path);
}
