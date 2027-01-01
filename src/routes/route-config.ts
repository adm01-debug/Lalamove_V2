import type React from 'react';
import { matchPath } from 'react-router-dom';
import { menuCategories } from '@/components/layout/sidebar-config';
import type { AppRole } from '@/lib/roles';

/**
 * UX-001 / UX-005 / UX-041: fonte unica do mapa de rotas.
 *
 * Antes existiam tres tabelas dizendo coisas diferentes sobre as mesmas telas:
 * `App.tsx` (path + guarda), `sidebar-config.ts` (label + papel) e
 * `breadcrumb-config.ts` (label + secao, indexado por *segmento* de URL). O
 * resultado era medivel: 16 rotas internas sem nome no breadcrumb (`/slo`,
 * `/telemetria`, `/reports/advanced` viravam "slo", "telemetria", "advanced")
 * e 9 telas com rotulo diferente entre menu e breadcrumb ("Roles" x "Papeis",
 * "Saude do Sistema" x "Saude").
 *
 * Aqui o menu passa a ser a fonte dos rotulos/secoes/papeis e o breadcrumb
 * deriva dele. Tela fora do menu entra em `ROTAS_FORA_DO_MENU`.
 */
export interface RouteConfig {
  path: string;
  label: string;
  description: string;
  /** Texto de apoio do cabecalho da tela (PageHeader). */
  subtitle?: string;
  section: string;
  /** Rota acima na hierarquia; alimenta o breadcrumb (UX-041). */
  parent?: string;
  requiredRole?: AppRole;
  menu: boolean;
  /** Icone do item de menu; usado tambem no atalho rapido derivado (item 617). */
  icon?: React.ElementType;
  /**
   * Item 617: pai apenas para o atalho rapido do breadcrumb (irma de negocio em
   * outra secao). Nao mexe na trilha nem no Voltar.
   */
  acoesDePai?: string;
}

const DESCRICOES: Record<string, string> = {
  "": "Visão geral do sistema",
  "dashboard": "Visão geral do sistema",
  "orders": "Gerenciamento de pedidos",
  "drivers": "Gestão de motoristas",
  "approvals": "Fila de aprovações pendentes",
  "aprovacoes-de-corrida": "Corridas acima do teto ou fora da Grande SP e ajuste do teto",
  "alerts": "Central de alertas do sistema",
  "incidents": "Registro de incidentes",
  "evaluations": "Avaliações de motoristas",
  "heatmap": "Visualização geográfica",
  "live-map": "Rastreamento em tempo real",
  "map": "Rastreamento em tempo real",
  "metrics": "Indicadores de performance",
  "delivery-metrics": "KPIs de entregas",
  "sla": "Monitoramento de SLA",
  "reports": "Relatórios e exportações",
  "notification-history": "Histórico de notificações",
  "alert-configurations": "Configurar alertas",
  "settings": "Configurações do sistema",
  "webhooks": "Gerenciar webhooks",
  "security": "Central de segurança",
  "permissions": "Gerenciar permissões",
  "roles": "Gerenciar papéis",
  "ip-whitelist": "Lista de IPs permitidos",
  "geo-blocking": "Bloqueio geográfico",
  "rate-limiting": "Limites de requisição",
  "password-reset-approvals": "Aprovações de reset",
  "system-health": "Saúde do sistema",
  "system-health-expanded": "Métricas detalhadas",
  "cache-status": "Status do cache",
  "cache-monitoring": "Monitoramento de cache",
  "job-queue": "Processamento em background",
  "risk-rules": "Configurar regras de risco",
};

/**
 * Item 604: titulo e subtitulo exibidos no cabecalho da pagina. Eram uma tabela
 * paralela (`pageConfig`) dentro do AppLayout, que divergia do rotulo do menu ao
 * renomear uma tela. Agora vivem aqui, no mesmo registro que alimenta menu,
 * breadcrumb e busca: onde nao ha entrada propria, o titulo e o `label`.
 */
const TITULOS_DA_PAGINA: Record<string, string> = {
  '/alert-configurations': 'Configurações de Alertas',
  '/cache-monitoring': 'Monitoramento de Cache',
  '/contacts': 'Contatos salvos',
  '/delivery-metrics': 'Métricas de Entrega',
  '/lalamove-quota': 'Quota Lalamove',
  '/notification-history': 'Histórico de Notificações',
  '/profile': 'Meu Perfil',
};

/** Item 617: texto de cada atalho rapido (o `label` da rota e curto demais). */
export const ROTULOS_DE_ACAO_RAPIDA: Record<string, string> = {
  '/approvals': 'Aprovações Pendentes',
  '/evaluations': 'Avaliações',
  '/live-map': 'Mapa ao Vivo',
  '/delivery-metrics': 'Métricas',
  '/alert-configurations': 'Configurar Alertas',
  '/notification-history': 'Histórico',
  '/drivers': 'Motoristas',
  '/risk-rules': 'Regras de Risco',
  '/incidents': 'Incidentes',
};

/** Item 617: quantos atalhos a trilha mostra no maximo. */
export const MAX_ACOES_RAPIDAS = 2;

/**
 * Item 617: atalhos rapidos derivados das rotas irmas no route-config. Sao as
 * telas cujo pai (de trilha ou de atalho) e a tela atual, mais as que dividem o
 * mesmo pai de atalho; no maximo `MAX_ACOES_RAPIDAS`. Antes era um record
 * escrito a mao que ficava desatualizado quando uma tela saia do menu.
 */
export function acoesRapidasDePath(pathname: string): RouteConfig[] {
  const path = ALIASES_DE_ROTA[pathname] ?? pathname;
  const rota = rotaPorPath(path);
  if (!rota) return [];
  const paiDoAtalho = (r: RouteConfig) => r.acoesDePai ?? r.parent;
  const grupo = paiDoAtalho(rota);
  const ordenar = (lista: RouteConfig[]) =>
    [...lista].sort((a, b) => {
      const ia = Object.keys(ROTULOS_DE_ACAO_RAPIDA).indexOf(a.path);
      const ib = Object.keys(ROTULOS_DE_ACAO_RAPIDA).indexOf(b.path);
      const oa = ia === -1 ? Number.MAX_SAFE_INTEGER : ia;
      const ob = ib === -1 ? Number.MAX_SAFE_INTEGER : ib;
      return oa - ob || a.path.localeCompare(b.path);
    });
  const filhas = ordenar(routeConfig.filter((outra) => outra.path !== path && paiDoAtalho(outra) === path));
  const irmas = ordenar(
    routeConfig.filter((outra) => {
      if (outra.path === path) return false;
      const pai = paiDoAtalho(outra);
      return grupo !== undefined && pai === grupo && pai !== path;
    }),
  );
  return [...filhas, ...irmas].slice(0, MAX_ACOES_RAPIDAS);
}

const SUBTITULOS_DA_PAGINA: Record<string, string> = {
  '/': 'Visão geral do sistema',
  '/orders': 'Gerencie entregas Lalamove',
  '/drivers': 'Avaliação e screening',
  '/approvals': 'Fila de aprovação manual',
  '/incidents': 'Gestão de ocorrências',
  '/metrics': 'Dashboard de performance',
  '/live-map': 'Rastreamento em tempo real',
  '/alerts': 'Central de notificações',
  '/reports': 'Análises e métricas',
  '/heatmap': 'Regiões com maior volume',
  '/sla': 'Métricas de performance em tempo real',
  '/risk-rules': 'Configure o cálculo de score',
  '/webhooks': 'Eventos recebidos do Lalamove',
  '/settings': 'Preferências do sistema',
  '/profile': 'Informações da sua conta',
  '/delivery-metrics': 'Análise detalhada de performance',
  '/evaluations': 'Histórico de avaliações de motoristas',
  '/alert-configurations': 'Canais e templates de notificação',
  '/system-health': 'Monitoramento de serviços',
  '/cache-monitoring': 'Performance e estatísticas',
  '/job-queue': 'Tarefas em processamento',
  '/notification-history': 'Registro de alertas enviados',
  '/contacts': 'Busca, edição e exclusão de contatos',
  '/lalamove-quota': 'Painel de rate limit',
  '/lalamove-operacoes': 'Histórico, extratos, cupons e frota',
};

/**
 * UX-019: rotas que só existem por compatibilidade e redirecionam para a
 * canônica (`App.tsx` usa `<Navigate replace>`). Recentes, favoritos e
 * prefetch gravam a canônica, para o menu não ter a mesma tela duas vezes.
 */
export const ALIASES_DE_ROTA: Record<string, string> = {
  '/dashboard': '/',
  // item 50: `/map` e o link legado do mapa; a tela mora em `/live-map`.
  '/map': '/live-map',
};

/**
 * Item 458 (UX-002): o `App.tsx` e DERIVADO desta tabela.
 *
 * Antes as 57 rotas eram escritas a mao no `App.tsx` (path, componente e
 * guarda) e so os rotulos/secoes vinham daqui: cadastrar uma tela exigia
 * editar os dois arquivos e esquecer um deles deixava a rota sem nome ou com
 * a guarda errada. Agora cada rota declara aqui o componente e a guarda; o
 * `App.tsx` so percorre `ROTAS_PUBLICAS`, `ROTAS_INTERNAS` e
 * `REDIRECIONAMENTOS` para montar os `<Route>`.
 */
export interface RotaPublica {
  path: string;
  /** Nome do componente lazy declarado no `App.tsx`. */
  componente: string;
}

export interface RotaInterna {
  path: string;
  /** Nome do componente lazy declarado no `App.tsx`. */
  componente: string;
  /** Papel minimo exigido pelo `ProtectedRoute` do `App.tsx`. */
  papel: AppRole;
  /**
   * `false` libera a rota de quem parou no primeiro fator. O padrao do
   * `ProtectedRoute` e EXIGIR MFA, entao toda rota declara a decisao, mesmo a
   * que libera (etapa 038).
   */
  requireMFA: boolean;
}

/** Rota que nao renderiza pagina: so redireciona para a canonica. */
export interface Redirecionamento {
  de: string;
  para: string;
}

/** Telas de autenticacao: ficam fora do `ProtectedRoute` e do `AppLayout`. */
export const ROTAS_PUBLICAS: RotaPublica[] = [
  { path: '/auth', componente: 'AuthPage' },
  { path: '/forgot-password', componente: 'ForgotPasswordPage' },
  { path: '/reset-password', componente: 'ResetPasswordPage' },
  { path: '/mfa-verify', componente: 'MFAVerifyPage' },
  { path: '/mfa-enroll', componente: 'MFAEnrollPage' },
  { path: '/unauthorized', componente: 'UnauthorizedPage' },
];

const ROTA_INICIAL: RotaInterna = {
  path: '/',
  componente: 'DashboardRedesigned',
  // Item 51: papel minimo viewer.
  papel: 'viewer',
  requireMFA: false,
};

/** Somente admin, com o segundo fator obrigatorio (etapa 37). */
const ROTAS_ADMIN: RotaInterna[] = [
  { path: '/security', papel: 'admin', componente: 'SecurityDashboardPage', requireMFA: true },
  { path: '/roles', papel: 'admin', componente: 'RolesPage', requireMFA: true },
  { path: '/permissions', papel: 'admin', componente: 'PermissionsPage', requireMFA: true },
  { path: '/ip-whitelist', papel: 'admin', componente: 'IPWhitelistPage', requireMFA: true },
  { path: '/rate-limiting', papel: 'admin', componente: 'RateLimitDashboardPage', requireMFA: true },
  { path: '/geo-blocking', papel: 'admin', componente: 'GeoBlockingPage', requireMFA: true },
  { path: '/password-reset-approvals', papel: 'admin', componente: 'PasswordResetApprovalsPage', requireMFA: true },
  { path: '/telemetria', papel: 'admin', componente: 'AdminTelemetriaPage', requireMFA: true },
  { path: '/settings/messaging', papel: 'admin', componente: 'MessagingSettingsPage', requireMFA: true },
  { path: '/lalamove-quota', papel: 'admin', componente: 'LalamoveQuotaPage', requireMFA: true },
];

/** Manager+, com o segundo fator obrigatorio (etapa 038). */
const ROTAS_COM_MFA: RotaInterna[] = [
  { path: '/risk-rules', papel: 'manager', componente: 'RiskRulesPage', requireMFA: true },
  { path: '/webhooks', papel: 'manager', componente: 'WebhooksPage', requireMFA: true },
  { path: '/settings/uapi', papel: 'manager', componente: 'UAPISettingsPage', requireMFA: true },
  { path: '/settings/lalamove', papel: 'manager', componente: 'LalamoveSettingsPage', requireMFA: true },
  { path: '/settings/maps', papel: 'manager', componente: 'MapsSettingsPage', requireMFA: true },
  { path: '/external-data', papel: 'manager', componente: 'ExternalDataPage', requireMFA: true },
];

/** Telas do dia a dia: abertas tambem para quem parou no primeiro fator. */
const ROTAS_SEM_MFA: RotaInterna[] = [
  { path: '/orders', papel: 'operator', componente: 'OrdersPage', requireMFA: false },
  { path: '/drivers', papel: 'operator', componente: 'DriversPage', requireMFA: false },
  { path: '/contacts', papel: 'operator', componente: 'ContactsPage', requireMFA: false },
  { path: '/lalamove-operacoes', papel: 'operator', componente: 'LalamoveOperationsPage', requireMFA: false },
  { path: '/approvals', papel: 'manager', componente: 'ApprovalsPage', requireMFA: false },
  { path: '/aprovacoes-de-corrida', papel: 'manager', componente: 'AprovacoesDeCorridaPage', requireMFA: false },
  { path: '/incidents', papel: 'operator', componente: 'IncidentsPage', requireMFA: false },
  { path: '/evaluations', papel: 'operator', componente: 'EvaluationsPage', requireMFA: false },
  { path: '/live-map', papel: 'viewer', componente: 'LiveMapPage', requireMFA: false },
  { path: '/map-tools', papel: 'manager', componente: 'MapToolsPage', requireMFA: false },
  { path: '/heatmap', papel: 'viewer', componente: 'HeatmapPage', requireMFA: false },
  { path: '/metrics', papel: 'viewer', componente: 'MetricsPage', requireMFA: false },
  { path: '/delivery-metrics', papel: 'viewer', componente: 'DeliveryMetricsPage', requireMFA: false },
  { path: '/slo', papel: 'manager', componente: 'SLODashboardPage', requireMFA: false },
  { path: '/sla', papel: 'viewer', componente: 'SLADashboardPage', requireMFA: false },
  { path: '/performance', papel: 'manager', componente: 'PerformanceDashboardPage', requireMFA: false },
  { path: '/error-monitoring', papel: 'manager', componente: 'ErrorMonitoringPage', requireMFA: false },
  { path: '/alerts', papel: 'operator', componente: 'AlertsPage', requireMFA: false },
  { path: '/alert-configurations', papel: 'manager', componente: 'AlertConfigurationsPage', requireMFA: false },
  { path: '/notification-history', papel: 'viewer', componente: 'NotificationHistoryPage', requireMFA: false },
  { path: '/reports', papel: 'viewer', componente: 'ReportsPage', requireMFA: false },
  { path: '/reports/advanced', papel: 'viewer', componente: 'AdvancedReportsPage', requireMFA: false },
  { path: '/analytics', papel: 'viewer', componente: 'AnalyticsDashboardPage', requireMFA: false },
  { path: '/profile', papel: 'viewer', componente: 'ProfilePage', requireMFA: false },
  { path: '/preferences', papel: 'viewer', componente: 'UserPreferencesPage', requireMFA: false },
  { path: '/system-health', papel: 'manager', componente: 'SystemHealthPage', requireMFA: false },
  { path: '/cache-monitoring', papel: 'manager', componente: 'CacheMonitoringPage', requireMFA: false },
  { path: '/job-queue', papel: 'manager', componente: 'JobQueuePage', requireMFA: false },
  { path: '/settings', papel: 'manager', componente: 'SettingsPage', requireMFA: false },
];

/**
 * Rotas internas (dentro do `AppLayout`): o `App.tsx` gera um `<Route>` por
 * item, sempre com `ProtectedRoute requireMFA={requireMFA} requiredRole={papel}`.
 */
export const ROTAS_INTERNAS: RotaInterna[] = [
  ROTA_INICIAL,
  ...ROTAS_ADMIN,
  ...ROTAS_COM_MFA,
  ...ROTAS_SEM_MFA,
];

/**
 * Redirecionamentos (dentro do `AppLayout`, sem guarda): os apelidos legados de
 * `ALIASES_DE_ROTA` mais as telas unificadas da etapa 171 (FE-171).
 */
export const REDIRECIONAMENTOS: Redirecionamento[] = [
  ...Object.entries(ALIASES_DE_ROTA).map(([de, para]) => ({ de, para })),
  { de: '/system-health-expanded', para: '/system-health' },
  { de: '/cache-status', para: '/cache-monitoring' },
];

/** `true` quando a rota pode ser aberta sem o segundo fator. */
export function liberaSemMFA(path: string): boolean {
  return ROTAS_INTERNAS.find((rota) => rota.path === path)?.requireMFA === false;
}

/** Telas internas com rota em `App.tsx` que nao aparecem no menu lateral. */
const ROTAS_FORA_DO_MENU: RouteConfig[] = [
  { path: '/cache-status', label: 'Cache', description: 'Status do cache', section: 'Sistema', parent: '/settings', menu: false },
  { path: '/system-health-expanded', label: 'Saúde Detalhada', description: 'Métricas detalhadas', section: 'Sistema', parent: '/system-health', menu: false },
  { path: '/aprovacoes-de-corrida', label: 'Aprovações de corrida', description: 'Corridas acima do teto ou fora da Grande SP e ajuste do teto', section: 'Operações', parent: '/approvals', requiredRole: 'manager', menu: false },
];

/**
 * `/dashboard` e alias de `/` (redireciona) e nao aparece na lateral: fora dela
 * o rotulo nao carrega sufixo de menu.
 */
const ROTULOS_SEM_SUFIXO_DE_MENU: Record<string, string> = {
  '/dashboard': 'Dashboard',
};

/**
 * Item 239: a tabela manual de titulos que vivia no AppLayout (`pageConfig`)
 * veio para ca, para o nome de cada tela ficar no mesmo arquivo do mapa de
 * rotas. `title` vence o rotulo do menu (o menu usa rotulos de apresentacao,
 * como `Perfil`, que nao servem de titulo de pagina) e `subtitle` alimenta o
 * PageHeader; os dois tambem servem de padrao para as rotas sem entrada aqui.
 */
export const TITULOS_DE_PAGINA: Record<string, { title: string; subtitle: string }> = {
  '/': { title: 'Dashboard', subtitle: 'Visão geral do sistema' },
  '/dashboard': { title: 'Dashboard', subtitle: 'Visão geral do sistema' },
  '/orders': { title: 'Pedidos', subtitle: 'Gerencie entregas Lalamove' },
  '/drivers': { title: 'Motoristas', subtitle: 'Avaliação e screening' },
  '/approvals': { title: 'Aprovações', subtitle: 'Fila de aprovação manual' },
  '/aprovacoes-de-corrida': { title: 'Aprovações de corrida', subtitle: 'Corridas acima do teto ou fora da Grande SP e ajuste do teto' },
  '/incidents': { title: 'Incidentes', subtitle: 'Gestão de ocorrências' },
  '/metrics': { title: 'Métricas', subtitle: 'Dashboard de performance' },
  '/live-map': { title: 'Mapa ao Vivo', subtitle: 'Rastreamento em tempo real' },
  '/alerts': { title: 'Alertas', subtitle: 'Central de notificações' },
  '/reports': { title: 'Relatórios', subtitle: 'Análises e métricas' },
  '/heatmap': { title: 'Mapa de Calor', subtitle: 'Regiões com maior volume' },
  '/sla': { title: 'Dashboard SLA', subtitle: 'Métricas de performance em tempo real' },
  '/risk-rules': { title: 'Regras de Risco', subtitle: 'Configure o cálculo de score' },
  '/webhooks': { title: 'Webhooks', subtitle: 'Eventos recebidos do Lalamove' },
  '/settings': { title: 'Configurações', subtitle: 'Preferências do sistema' },
  '/profile': { title: 'Meu Perfil', subtitle: 'Informações da sua conta' },
  '/delivery-metrics': { title: 'Métricas de Entrega', subtitle: 'Análise detalhada de performance' },
  '/evaluations': { title: 'Avaliações', subtitle: 'Histórico de avaliações de motoristas' },
  '/alert-configurations': { title: 'Configurações de Alertas', subtitle: 'Canais e templates de notificação' },
  '/system-health': { title: 'Saúde do Sistema', subtitle: 'Monitoramento de serviços' },
  '/system-health-expanded': { title: 'Saúde Detalhada', subtitle: 'Métricas detalhadas dos serviços' },
  '/cache-status': { title: 'Status do Cache', subtitle: 'Origem e validade dos dados em cache' },
  '/cache-monitoring': { title: 'Monitoramento de Cache', subtitle: 'Performance e estatísticas' },
  '/job-queue': { title: 'Fila de Jobs', subtitle: 'Tarefas em processamento' },
  '/notification-history': { title: 'Histórico de Notificações', subtitle: 'Registro de alertas enviados' },
  '/contacts': { title: 'Contatos salvos', subtitle: 'Busca, edição e exclusão de contatos' },
  '/lalamove-quota': { title: 'Quota Lalamove', subtitle: 'Painel de rate limit' },
  '/lalamove-operacoes': { title: 'Operações Lalamove', subtitle: 'Histórico, extratos, cupons e frota' },
};

export function segmentoDePath(path: string): string {
  return path.split('/').filter(Boolean).pop() ?? '';
}

function paiDoPath(path: string): string | undefined {
  const partes = path.split('/').filter(Boolean);
  return partes.length > 1 ? `/${partes.slice(0, -1).join('/')}` : undefined;
}

/**
 * UX-050: telas cujo pai nao e prefixo de URL. Sem isso a lateral so acendia
 * item por prefixo (`/reports/advanced` acendia `/reports`) e a cadeia de
 * configuracao ficava apagada (`/alert-configurations` nao acendia `/alerts`).
 */
const PAIS_FORA_DO_PREFIXO: Record<string, string> = {
  '/alert-configurations': '/alerts',
  // UX-016 (item 460): telas de URL plana que pertencem a uma tela-mae. Sem o
  // pai declarado o Voltar e a trilha caem na rota anterior em vez de subir.
  '/notification-history': '/alerts',
  '/delivery-metrics': '/metrics',
  '/risk-rules': '/approvals',
  '/password-reset-approvals': '/profile',
  '/lalamove-quota': '/lalamove-operacoes',
};

/**
 * Item 617: irmao de negocio que mora em outra secao (`/drivers` e resolvido em
 * Operacoes). So o atalho rapido le este mapa; a trilha de `/drivers` e
 * `/orders` continua parando na raiz da secao.
 */
const PAIS_DOS_ATALHOS: Record<string, string> = {
  '/approvals': '/drivers',
  '/aprovacoes-de-corrida': '/approvals',
  '/evaluations': '/drivers',
  '/drivers': '/approvals',
  '/live-map': '/orders',
  '/delivery-metrics': '/orders',
};

const ROTAS_DO_MENU_LATERAL: RouteConfig[] = [
  ...menuCategories.flatMap((categoria) =>
    categoria.items.map((item): RouteConfig => ({
      path: item.path,
      label: TITULOS_DE_PAGINA[item.path]?.title ?? ROTULOS_SEM_SUFIXO_DE_MENU[item.path] ?? item.label,
      description: DESCRICOES[segmentoDePath(item.path)] ?? '',
      subtitle: TITULOS_DE_PAGINA[item.path]?.subtitle,
      section: categoria.label,
      parent: PAIS_FORA_DO_PREFIXO[item.path] ?? paiDoPath(item.path),
      acoesDePai: PAIS_DOS_ATALHOS[item.path],
      // Item 465: item sem papel explicito herda o papel da categoria (e o que a
      // lateral ja aplica). Sem herdar, `/settings` e `/risk-rules` entravam na
      // config como viewer enquanto o App.tsx exige manager.
      requiredRole: item.requiredRole ?? categoria.requiredRole,
      menu: true,
      icon: item.icon,
    })),
  ),
];

/** `requiredRole` que o `ProtectedRoute` do `App.tsx` aplica para abrir `path`. */
export function papelRequerido(path: string): AppRole {
  return ROTAS_INTERNAS.find((rota) => rota.path === path)?.papel ?? 'viewer';
}

/**
 * Item 458 (UX-002): a `routeConfig` nasce do menu e das telas sem menu
 * (`ROTAS_FORA_DO_MENU`). Rota nova em `ROTAS_INTERNAS` que nao apareca na
 * lateral entra aqui automaticamente, para nenhuma tela do `App.tsx` ficar sem
 * rotulo, breadcrumb ou trilha do Voltar.
 */
const rotaSemEntradaNaConfig = (rota: RotaInterna): RouteConfig => ({
  path: rota.path,
  label: rota.componente,
  description: DESCRICOES[segmentoDePath(rota.path)] ?? '',
  section: 'Sistema',
  parent: paiDoPath(rota.path),
  requiredRole: rota.papel,
  menu: false,
});

export const routeConfig: RouteConfig[] = [
  ...ROTAS_DO_MENU_LATERAL,
  ...ROTAS_FORA_DO_MENU,
  ...ROTAS_INTERNAS.filter(
    (rota) =>
      !ROTAS_DO_MENU_LATERAL.some((doMenu) => doMenu.path === rota.path) &&
      !ROTAS_FORA_DO_MENU.some((foraDoMenu) => foraDoMenu.path === rota.path),
  ).map(rotaSemEntradaNaConfig),
].sort((a, b) => (a.path === b.path ? 0 : a.path < b.path ? -1 : 1));

export function rotaPorPath(path: string): RouteConfig | undefined {
  return routeConfig.find((rota) => rota.path === path);
}

export function tituloDaPagina(pathname: string): { title: string; subtitle?: string } {
  const canonico = ALIASES_DE_ROTA[pathname] ?? pathname;
  const rota = rotaPorPath(canonico);
  const title = TITULOS_DA_PAGINA[canonico] ?? rota?.label ?? 'Dashboard';
  const subtitle = SUBTITULOS_DA_PAGINA[canonico];
  return subtitle ? { title, subtitle } : { title };
}

/**
 * Item 620: a regra de "item de menu ativo" num lugar so. Antes cada menu
 * decidia do seu jeito — a lateral e o menu mobile usavam `matchPath`, a barra
 * inferior usava `startsWith`, entao `/cache-status` acendia "Configuracoes" na
 * barra e nao acendia na lateral.
 *
 * So a rota atual acende. Pai declarado (`/alert-configurations` -> `/alerts`)
 * NAO acende: ele recebe o destaque de ancestral, que e outra coisa (UX-050),
 * e por isso continua separado em `cadeiaDeAncestrais`. `end` na raiz, para
 * `/` nao acender todas as telas.
 */
export function rotaAtiva(itemPath: string, pathname: string): boolean {
  if (itemPath === '/' || itemPath === '') return pathname === '/';
  if (itemPath.startsWith('#')) return false;
  return pathname === itemPath || matchPath({ path: itemPath, end: false }, pathname) !== null;
}

/**
 * Titulo e subtitulo do cabecalho de uma tela: a tabela manual vence, depois o
 * rotulo da rota no menu e, por fim, o rotulo do menu lateral inteiro (cobre
 * rota que ainda nao entrou no `routeConfig`).
 */
export function tituloDaRota(pathname: string): { title: string; subtitle?: string } {
  const daTabela = TITULOS_DE_PAGINA[pathname];
  if (daTabela) return daTabela;
  const rota = rotaPorPath(pathname);
  if (rota) return { title: rota.label, subtitle: rota.subtitle || rota.description || undefined };
  const doMenu = menuCategories.flatMap((c) => c.items).find((item) => item.path === pathname);
  if (doMenu) return { title: doMenu.label };
  return { title: 'Dashboard' };
}

/**
 * UX-050: ancestrais declarados da rota atual (a cadeia de `parent`, sem ela
 * mesma). A lateral acende esses itens para o dono ver onde esta dentro da
 * configuracao, mas so a rota atual recebe `aria-current="page"`.
 */
export function cadeiaDeAncestrais(path: string): string[] {
  const ancestrais: string[] = [];
  let atual = rotaPorPath(path)?.parent;
  while (atual && !ancestrais.includes(atual)) {
    ancestrais.push(atual);
    atual = rotaPorPath(atual)?.parent;
  }
  return ancestrais;
}

/**
 * U1 (docs/auditorias/PENDENCIAS_DOCS_X_REALIDADE_2026-12-05.md): o Voltar sobe
 * a hierarquia declarada aqui; sem pai, volta para a rota anterior do app; sem
 * anterior, vai para o inicio. Nunca `navigate(-1)` cego.
 */
export function destinoDeVoltar(pathname: string, previous: string | null): string {
  const rota = rotaPorPath(pathname);
  const pai = rota?.parent;
  if (pai && pai !== pathname) return pai;
  // UX-034: `previous` guarda a URL inteira para o Voltar devolver os filtros
  // aplicados; a comparacao de "mesma tela" usa so o caminho.
  const caminhoAnterior = previous?.split('?')[0];
  if (previous && caminhoAnterior !== pathname) return previous;
  // Item 470: tela sem pai, aberta por link direto, volta para a primeira tela
  // da sua secao no menu (ex.: /incidents -> /approvals) em vez do inicio.
  const secao = rota?.section ? rotaDaSecao(rota.section) : undefined;
  if (secao && secao !== pathname) return secao;
  return '/';
}

/** Primeira tela do menu de cada secao — o "inicio" daquela secao. */
const ROTA_DA_SECAO: Record<string, string> = Object.fromEntries(
  menuCategories
    .filter((categoria) => categoria.items.length > 0)
    .map((categoria) => [categoria.label, categoria.items[0].path]),
);

export function rotaDaSecao(section: string): string | undefined {
  return ROTA_DA_SECAO[section];
}

/**
 * Chaves por *segmento* (`/reports/advanced` registra `advanced`), que e o que o
 * `SmartBreadcrumbs` consulta ao montar a trilha. Colisao de segmento fica com o
 * path mais curto (a tela "dona" do segmento).
 */
function construirMapas() {
  const labels: Record<string, { label: string; description: string }> = {};
  const secoes: Record<string, string> = {};
  const ordenadas = [...routeConfig].sort(
    (a, b) =>
      a.path.split('/').filter(Boolean).length - b.path.split('/').filter(Boolean).length ||
      a.path.localeCompare(b.path),
  );
  for (const rota of ordenadas) {
    const chave = segmentoDePath(rota.path);
    if (!(chave in labels)) {
      labels[chave] = { label: rota.label, description: rota.description };
      if (chave) secoes[chave] = rota.section;
    }
  }
  return { labels, secoes };
}

const mapas = construirMapas();

export const routeLabels = mapas.labels;
export const routeToSection = mapas.secoes;

/**
 * UX-041: trilha do breadcrumb pela cadeia de `parent`, nao por split de URL.
 * `/cache-status` fica Configuracoes > Cache mesmo sem estar dentro de /settings.
 */
export function breadcrumbDoPath(path: string): RouteConfig[] {
  const trilha: RouteConfig[] = [];
  let atual = rotaPorPath(path);
  while (atual && !trilha.some((rota) => rota.path === atual!.path)) {
    trilha.unshift(atual);
    atual = atual.parent ? rotaPorPath(atual.parent) : undefined;
  }
  return trilha;
}