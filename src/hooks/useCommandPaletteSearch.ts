import { logger } from '@/utils/logger';
import { useEffect, useState, useCallback, useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { useTheme } from '@/hooks/useTheme';
import { supabase } from '@/integrations/supabase/client';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { buildOrIlike } from '@/lib/postgrest';
import { colunasDaBuscaDeMotorista } from '@/lib/telefoneRestrito';
import { useFuseSearchWithMatches } from '@/hooks/useFuseSearch';
import { getHighestRole, meetsRole, type AppRole } from '@/lib/roles';
import { usePermissions } from '@/hooks/usePermissions';
import { linkDoPedido, linkDoMotorista, linkDoAlerta, linkDoItem } from '@/lib/linksCanonicos';
import {
  LayoutDashboard, Package, Users, Map, Bell, Settings,
  Shield, BarChart3, Truck, Flame, Activity, Scale,
  Webhook, AlertTriangle, History, ClipboardCheck,
  HardDrive, Globe, KeyRound, Moon, Sun, LogOut,
  RefreshCw, FileText, Keyboard,
} from 'lucide-react';

export interface SearchResult {
  id: string;
  type: 'order' | 'driver' | 'alert' | 'approval';
  title: string;
  subtitle?: string;
  badge?: { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' };
  path: string;
  timestamp?: string;
}

export interface RecentSearch {
  query: string;
  timestamp: number;
}

export interface NavigationItem {
  id: string;
  label: string;
  icon: React.ElementType;
  path: string;
  keywords?: string[];
  shortcut?: string;
  category: 'main' | 'operations' | 'analytics' | 'security' | 'settings';
  badge?: number;
  // Etapa 256 (M-132): a paleta era a terceira cópia estática dos destinos e
  // não tinha filtro de papel — um viewer via (e tentava abrir) /roles.
  requiredRole?: AppRole;
}

export interface QuickAction {
  id: string;
  label: string;
  icon: React.ElementType;
  action: () => void;
  shortcut?: string;
  category: 'navigation' | 'actions' | 'theme';
  description?: string;
}

const RECENT_SEARCHES_KEY = 'commandPalette:recentSearches';
const FAVORITES_KEY = 'commandPalette:favorites';
const MAX_RECENT_SEARCHES = 5;

export function getRecentSearches(): RecentSearch[] {
  try {
    const stored = localStorage.getItem(RECENT_SEARCHES_KEY);
    if (!stored) return [];
    return JSON.parse(stored);
  } catch { return []; }
}

export function saveRecentSearch(query: string): void {
  if (!query || query.length < 2) return;
  const recent = getRecentSearches();
  const filtered = recent.filter(s => s.query.toLowerCase() !== query.toLowerCase());
  const updated = [{ query, timestamp: Date.now() }, ...filtered].slice(0, MAX_RECENT_SEARCHES);
  try { localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(updated)); } catch { /* Item 256: historico local opcional (modo privado/cota). */ }
}

export function removeRecentSearch(query: string): RecentSearch[] {
  const recent = getRecentSearches();
  const updated = recent.filter(s => s.query !== query);
  try { localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(updated)); } catch { /* Item 256: historico local opcional (modo privado/cota). */ }
  return updated;
}

export function getFavorites(): string[] {
  try {
    const stored = localStorage.getItem(FAVORITES_KEY);
    if (!stored) return [];
    return JSON.parse(stored);
  } catch { return []; }
}

export function toggleFavorite(path: string): string[] {
  const favorites = getFavorites();
  const updated = favorites.includes(path) ? favorites.filter(f => f !== path) : [...favorites, path];
  try { localStorage.setItem(FAVORITES_KEY, JSON.stringify(updated)); } catch { /* Item 256: favoritos locais opcionais (modo privado/cota). */ }
  return updated;
}

export function useCommandPaletteSearch() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [recentSearches, setRecentSearches] = useState<RecentSearch[]>([]);
  const [favorites, setFavorites] = useState<string[]>([]);
  const debouncedQuery = useDebouncedValue(query, 300);

  // Ao fechar, limpa o termo e a lista: feito na transicao (evento), nao num
  // efeito, para nao disparar render em cascata.
  const handleOpenChange = useCallback((next: boolean) => {
    setOpen(next);
    if (!next) {
      setQuery('');
      setSearchResults([]);
    }
  }, []);

  const navigate = useNavigate();
  const location = useLocation();
  const { signOut, user } = useAuth();
  const { theme, toggleTheme: themeToggle } = useTheme();
  const { userRoles } = usePermissions();
  const userRole = getHighestRole(userRoles);

  // Keyboard shortcut
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement)?.tagName))) {
        e.preventDefault();
        setOpen(o => !o);
      }
      if (e.key === 'Escape' && open) handleOpenChange(false);
    };
    document.addEventListener('keydown', down);
    return () => document.removeEventListener('keydown', down);
  }, [open, handleOpenChange]);

  useEffect(() => {
    if (!open) { return; }
    setRecentSearches(getRecentSearches());
    setFavorites(getFavorites());
  }, [open]);

  const navigateTo = useCallback((path: string) => {
    navigate(path);
    handleOpenChange(false);
  }, [navigate, handleOpenChange]);

  const handleSelectResult = useCallback((path: string, searchQuery?: string) => {
    if (searchQuery) saveRecentSearch(searchQuery);
    // UX-151: o termo digitado vai junto (`?q=`) para a tela de destino filtrar
    // a lista e o link continuar reproduzindo a busca. Os links canônicos (item 511)
    // carregam o id no parâmetro do próprio item; `?highlight=` segue aceito por compatibilidade.
    const termo = searchQuery?.trim();
    let destino = path;
    if (termo) {
      const [caminho, queryString = ''] = path.split('?');
      const params = new URLSearchParams(queryString);
      if (!params.has('q')) params.set('q', termo);
      destino = `${caminho}?${params.toString()}`;
    }
    navigateTo(destino);
  }, [navigateTo]);

  const handleToggleTheme = useCallback(() => { themeToggle(); setOpen(false); }, [themeToggle]);
  const handleSignOut = useCallback(async () => { await signOut(); setOpen(false); }, [signOut]);
  const handleRefreshPage = useCallback(() => { window.location.reload(); setOpen(false); }, []);

  const navigationItems: NavigationItem[] = useMemo(() => ([
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, path: '/', keywords: ['home', 'inicio', 'principal'], shortcut: 'G D', category: 'main' },
    { id: 'orders', label: 'Pedidos', icon: Package, path: '/orders', keywords: ['entregas', 'delivery', 'compras'], shortcut: 'G O', category: 'main', requiredRole: 'operator' },
    { id: 'drivers', label: 'Motoristas', icon: Users, path: '/drivers', keywords: ['entregadores', 'condutores'], shortcut: 'G M', category: 'main', requiredRole: 'operator' },
    { id: 'approvals', label: 'Aprovações', icon: Shield, path: '/approvals', keywords: ['pendentes', 'revisar', 'aprovar'], shortcut: 'G A', category: 'main', requiredRole: 'manager' },
    { id: 'map', label: 'Mapa ao Vivo', icon: Map, path: '/map', keywords: ['rastreamento', 'tracking', 'localizacao', 'gps'], shortcut: 'G L', category: 'main' },
    { id: 'incidents', label: 'Incidentes', icon: AlertTriangle, path: '/incidents', keywords: ['problemas', 'ocorrencias', 'eventos'], category: 'operations', requiredRole: 'operator' },
    { id: 'evaluations', label: 'Avaliações', icon: ClipboardCheck, path: '/evaluations', keywords: ['score', 'risco', 'nota'], category: 'operations', requiredRole: 'operator' },
    { id: 'risk-rules', label: 'Regras de Risco', icon: Scale, path: '/risk-rules', keywords: ['configuracao', 'regras'], category: 'operations', requiredRole: 'manager' },
    { id: 'metrics', label: 'Métricas', icon: BarChart3, path: '/metrics', keywords: ['graficos', 'estatisticas', 'dados'], category: 'analytics' },
    { id: 'delivery-metrics', label: 'Métricas de Entregas', icon: Truck, path: '/delivery-metrics', keywords: ['performance', 'kpi'], category: 'analytics' },
    { id: 'sla', label: 'Dashboard SLA', icon: Activity, path: '/sla', keywords: ['tempo', 'performance', 'acordo'], category: 'analytics' },
    { id: 'heatmap', label: 'Mapa de Calor', icon: Flame, path: '/heatmap', keywords: ['regioes', 'zonas', 'densidade'], category: 'analytics' },
    { id: 'reports', label: 'Relatórios', icon: FileText, path: '/reports', keywords: ['exportar', 'pdf', 'dados'], category: 'analytics' },
    { id: 'alerts', label: 'Alertas', icon: Bell, path: '/alerts', keywords: ['notificacoes', 'avisos'], category: 'operations', requiredRole: 'operator' },
    { id: 'alert-config', label: 'Config. Alertas', icon: Bell, path: '/alert-configurations', keywords: ['configuracao', 'regras'], category: 'operations', requiredRole: 'manager' },
    { id: 'notification-history', label: 'Histórico Notificações', icon: History, path: '/notification-history', keywords: ['log', 'historico'], category: 'operations' },
    { id: 'webhooks', label: 'Webhooks', icon: Webhook, path: '/webhooks', keywords: ['api', 'eventos', 'integracao'], category: 'settings', requiredRole: 'manager' },
    { id: 'security', label: 'Central Segurança', icon: Shield, path: '/security', keywords: ['protecao', 'auditoria'], shortcut: 'G S', category: 'security', requiredRole: 'admin' },
    { id: 'roles', label: 'Roles', icon: Users, path: '/roles', keywords: ['permissoes', 'usuarios', 'cargos'], category: 'security', requiredRole: 'admin' },
    { id: 'permissions', label: 'Permissões', icon: Shield, path: '/permissions', keywords: ['acesso', 'controle'], category: 'security', requiredRole: 'admin' },
    { id: 'ip-whitelist', label: 'IP Whitelist', icon: Shield, path: '/ip-whitelist', keywords: ['seguranca', 'bloqueio'], category: 'security', requiredRole: 'admin' },
    { id: 'geo-blocking', label: 'Bloqueio Geográfico', icon: Globe, path: '/geo-blocking', keywords: ['pais', 'regiao', 'bloqueio'], category: 'security', requiredRole: 'admin' },
    { id: 'password-reset', label: 'Reset de Senha', icon: KeyRound, path: '/password-reset-approvals', keywords: ['usuarios', 'senha'], category: 'security', requiredRole: 'admin' },
    { id: 'cache-monitoring', label: 'Cache Monitor', icon: HardDrive, path: '/cache-monitoring', keywords: ['performance', 'sistema', 'memoria'], category: 'settings', requiredRole: 'manager' },
    { id: 'system-health', label: 'Saúde do Sistema', icon: Activity, path: '/system-health', keywords: ['status', 'monitoramento'], category: 'settings', requiredRole: 'manager' },
    { id: 'settings', label: 'Configurações', icon: Settings, path: '/settings', keywords: ['preferencias', 'conta'], shortcut: 'G ,', category: 'settings', requiredRole: 'manager' },
  ] as NavigationItem[]).filter((item) => meetsRole(userRole, item.requiredRole)), [userRole]);

  const quickActions: QuickAction[] = useMemo(() => ([
    { id: 'toggle-theme', label: theme === 'dark' ? 'Modo Claro' : 'Modo Escuro', icon: theme === 'dark' ? Sun : Moon, action: handleToggleTheme, shortcut: 'T', category: 'theme', description: 'Alternar tema da interface' },
    { id: 'refresh', label: 'Atualizar Página', icon: RefreshCw, action: handleRefreshPage, shortcut: '⌘ R', category: 'actions', description: 'Recarregar a página atual' },
    { id: 'keyboard-shortcuts', label: 'Atalhos de Teclado', icon: Keyboard, action: () => { setOpen(false); document.dispatchEvent(new KeyboardEvent('keydown', { key: '?' })); }, shortcut: '?', category: 'actions', description: 'Ver todos os atalhos disponíveis' },
    { id: 'logout', label: 'Sair da Conta', icon: LogOut, action: handleSignOut, shortcut: '⌘ Q', category: 'actions', description: 'Encerrar sessão atual' },
  ] as QuickAction[]), [theme, handleToggleTheme, handleRefreshPage, handleSignOut]);

  // Search database — paralelo com AbortController para cancelar buscas anteriores
  useEffect(() => {
    if (!debouncedQuery || debouncedQuery.length < 2) { return; }
    const controller = new AbortController();
    const searchDatabase = async () => {
      setIsSearching(true);
      try {
        const [ordersRes, driversRes, alertsRes, approvalsRes] = await Promise.all([
          supabase.from('lalamove_orders').select('id, lalamove_id, customer_name, delivery_address, status, created_at').or(buildOrIlike(['customer_name', 'lalamove_id', 'delivery_address'], debouncedQuery)).order('created_at', { ascending: false }).limit(5).abortSignal(controller.signal),
          supabase.from('drivers_safe_view').select('id, name, phone, vehicle_type, status, risk_level').or(buildOrIlike(colunasDaBuscaDeMotorista(debouncedQuery), debouncedQuery)).limit(5).abortSignal(controller.signal),
          supabase.from('alerts').select('id, title, message, severity, type, created_at, is_read').or(buildOrIlike(['title', 'message'], debouncedQuery)).order('created_at', { ascending: false }).limit(5).abortSignal(controller.signal),
          supabase.from('driver_approval_queue').select('id, driver_name, driver_id, status, risk_score, requested_at').eq('status', 'PENDING').or(buildOrIlike(['driver_name'], debouncedQuery)).limit(3).abortSignal(controller.signal),
        ]);
        if (controller.signal.aborted) return;
        const results: SearchResult[] = [];
        if (ordersRes.error) logger.error('Busca de pedidos falhou:', ordersRes.error);
        ordersRes.data?.forEach(order => results.push({ id: order.id, type: 'order', title: order.customer_name, subtitle: order.lalamove_id, badge: { label: order.status, variant: order.status === 'COMPLETED' ? 'default' : order.status === 'CANCELLED' ? 'destructive' : 'secondary' }, path: linkDoPedido(order.id), timestamp: order.created_at }));
        if (driversRes.error) logger.error('Busca de motoristas falhou:', driversRes.error);
        driversRes.data?.forEach(driver => results.push({
          id: driver.id ?? '', type: 'driver', title: driver.name ?? '', subtitle: driver.phone || driver.vehicle_type || '',
          badge: { label: driver.risk_level || driver.status || '', variant: driver.status === 'BLOCKED' || driver.risk_level === 'HIGH' ? 'destructive' : driver.status === 'APPROVED' ? 'default' : 'secondary' },
          path: linkDoMotorista(driver.id ?? ''),
        }));
        if (alertsRes.error) logger.error('Busca de alertas falhou:', alertsRes.error);
        alertsRes.data?.forEach(alert => results.push({ id: alert.id, type: 'alert', title: alert.title, subtitle: alert.message?.substring(0, 50), badge: { label: alert.severity, variant: alert.severity === 'CRITICAL' ? 'destructive' : alert.severity === 'WARNING' ? 'secondary' : 'outline' }, path: linkDoAlerta(alert.id), timestamp: alert.created_at }));
        if (approvalsRes.error) logger.error('Busca de aprovações falhou:', approvalsRes.error);
        approvalsRes.data?.forEach(approval => results.push({ id: approval.id, type: 'approval', title: approval.driver_name || 'Motorista', subtitle: `Risco: ${approval.risk_score}`, badge: { label: 'PENDENTE', variant: 'secondary' }, path: linkDoItem(approval.id), timestamp: approval.requested_at }));
        setSearchResults(results);
      } catch (error) {
        if (!controller.signal.aborted) logger.error('Search error:', error);
      } finally {
        if (!controller.signal.aborted) setIsSearching(false);
      }
    };
    searchDatabase();
    return () => controller.abort();
  }, [debouncedQuery]);



  const navSearchKeys = useMemo(() => ['label', 'keywords'], []);
  const navSearchResults = useFuseSearchWithMatches(navigationItems, navSearchKeys, query);
  // Termo curto demais nao deixa resultado antigo na tela (derivado, sem efeito).
  const buscaCurta = !debouncedQuery || debouncedQuery.length < 2;
  const resultadosVisiveis = buscaCurta ? [] : searchResults;

  const filteredNavigation = query.trim() ? navSearchResults.map(r => ({ ...r.item, _matches: r.matches })) : navigationItems;

  const groupedNavigation = useMemo(() => {
    const groups: Record<string, NavigationItem[]> = { main: [], operations: [], analytics: [], security: [], settings: [] };
    filteredNavigation.forEach(item => { groups[item.category].push(item); });
    return groups;
  }, [filteredNavigation]);

  const favoriteItems = useMemo(() => navigationItems.filter(item => favorites.includes(item.path)), [navigationItems, favorites]);

  return {
    open, setOpen, handleOpenChange, query, setQuery, isSearching, searchResults: resultadosVisiveis, recentSearches, setRecentSearches,
    favorites, setFavorites, navigateTo, handleSelectResult, quickActions, groupedNavigation,
    favoriteItems, navigationItems, location, user,
  };
}
