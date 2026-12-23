/**
 * Item 481: ao abrir uma rota lazy, o esqueleto imita o tipo de tela que vai
 * chegar (painel, lista, formulario ou mapa) em vez de um spinner generico.
 */
export type TipoDeEsqueleto = 'painel' | 'lista' | 'formulario' | 'mapa';

const ROTAS_DE_LISTA = [
  '/orders', '/drivers', '/alerts', '/incidents', '/approvals', '/webhooks', '/job-queue',
  '/contacts', '/notification-history', '/evaluations', '/alert-configurations', '/roles',
  '/permissions', '/ip-whitelist', '/rate-limiting', '/geo-blocking', '/password-reset-approvals',
  '/telemetria', '/error-monitoring',
];
const ROTAS_DE_FORMULARIO = [
  '/settings', '/profile', '/user-preferences', '/bitrix24', '/uapi-settings', '/lalamove-settings',
  '/maps-settings', '/messaging-settings', '/security', '/risk-rules',
];
const ROTAS_DE_MAPA = ['/live-map', '/map', '/heatmap', '/map-tools', '/lalamove-operations'];

export function tipoDeEsqueleto(pathname: string): TipoDeEsqueleto {
  const rota = `/${pathname.split('/').filter(Boolean)[0] ?? ''}`;
  if (ROTAS_DE_MAPA.includes(rota)) return 'mapa';
  if (ROTAS_DE_FORMULARIO.includes(rota)) return 'formulario';
  if (ROTAS_DE_LISTA.includes(rota)) return 'lista';
  return 'painel';
}
