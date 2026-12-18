import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  routeConfig,
  routeLabels,
  routeToSection,
  breadcrumbDoPath,
  segmentoDePath,
  rotaPorPath,
  cadeiaDeAncestrais,
  ALIASES_DE_ROTA,
  destinoDeVoltar,
} from '../route-config';
import { sectionConfig } from '@/components/ui/breadcrumb-config';

const ROTAS_PUBLICAS = [
  '/auth',
  '/forgot-password',
  '/reset-password',
  '/mfa-verify',
  '/mfa-enroll',
  '/unauthorized',
];

function rotasInternasDoApp(): string[] {
  const fonte = readFileSync(join(process.cwd(), 'src/App.tsx'), 'utf8');
  // UX-019: alias (ex.: /dashboard) e <Navigate replace>, nao rota propria —
  // ele vive em ALIASES_DE_ROTA e nao precisa de entrada no routeConfig.
  const aliases = Object.keys(ALIASES_DE_ROTA);
  return [...fonte.matchAll(/path="([^"]*)"/g)]
    .map((m) => m[1])
    .filter((p) => p !== '*' && !ROTAS_PUBLICAS.includes(p) && !aliases.includes(p));
}

describe('route-config e a fonte unica das rotas (UX-001 / UX-005 / UX-041)', () => {
  it('toda rota interna do App.tsx tem entrada no route-config', () => {
    const semEntrada = rotasInternasDoApp().filter((path) => !rotaPorPath(path));
    expect(semEntrada).toEqual([]);
  });

  it('o breadcrumb nao diverge do rotulo do menu', () => {
    const divergentes = routeConfig
      .filter((rota) => routeLabels[segmentoDePath(rota.path)]?.label !== rota.label)
      .map((rota) => `${rota.path} -> ${routeLabels[segmentoDePath(rota.path)]?.label} (esperado ${rota.label})`);
    expect(divergentes).toEqual([]);
  });

  it('toda secao usada tem estilo em sectionConfig', () => {
    const semEstilo = [...new Set(routeConfig.map((r) => r.section))].filter((s) => !sectionConfig[s]);
    expect(semEstilo).toEqual([]);
  });

  it('a trilha segue a cadeia de parent, nao o split da URL', () => {
    expect(breadcrumbDoPath('/reports/advanced').map((r) => r.path)).toEqual(['/reports', '/reports/advanced']);
    expect(breadcrumbDoPath('/cache-status').map((r) => r.path)).toEqual(['/settings', '/cache-status']);
    expect(breadcrumbDoPath('/orders').map((r) => r.label)).toEqual(['Pedidos']);
  });

  it('rotas que antes caiam no segmento cru agora tem nome', () => {
    // N8/N9 da auditoria: '/reports/advanced' virava 'advanced', '/settings/uapi' virava 'uapi'.
    expect(routeLabels.advanced?.label).toBe('Relatórios Avançados');
    expect(routeLabels.uapi?.label).toBe('UAPI Settings');
    expect(routeLabels.slo?.label).toBe('Dashboard SLO');
    expect(routeLabels.telemetria?.label).toBe('Telemetria BD');
    expect(routeToSection.advanced).toBe('Analytics');
  });

  it('a lateral acende os pais declarados, mesmo fora do prefixo da URL (UX-050)', () => {
    expect(cadeiaDeAncestrais('/alert-configurations')).toEqual(['/alerts']);
    expect(cadeiaDeAncestrais('/reports/advanced')).toEqual(['/reports']);
    expect(cadeiaDeAncestrais('/orders')).toEqual([]);
    expect(rotaPorPath('/alert-configurations')?.parent).toBe('/alerts');
  });
});
describe('route-config: telas de URL plana com tela-mae declarada (item 460)', () => {
  it.each([
    ['/notification-history', '/alerts'],
    ['/delivery-metrics', '/metrics'],
    ['/alert-configurations', '/alerts'],
    ['/risk-rules', '/approvals'],
    ['/password-reset-approvals', '/profile'],
    ['/lalamove-quota', '/lalamove-operacoes'],
  ])('%s tem pai %s', (filha, pai) => {
    expect(rotaPorPath(filha)?.parent).toBe(pai);
    expect(rotaPorPath(pai)).toBeDefined();
    expect(breadcrumbDoPath(filha).map((rota) => rota.path)).toEqual([pai, filha]);
    expect(destinoDeVoltar(filha, '/orders')).toBe(pai);
  });

  it('nenhum parent aponta para a propria rota nem gera ciclo', () => {
    for (const rota of routeConfig) {
      expect(rota.parent, rota.path).not.toBe(rota.path);
      const ancestrais = cadeiaDeAncestrais(rota.path);
      expect(new Set(ancestrais).size, rota.path).toBe(ancestrais.length);
    }
  });
});
