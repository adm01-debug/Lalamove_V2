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
import { ROLE_ORDER } from '@/lib/roles';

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
/**
 * Item 461: a config e escrita a mao (menu + ROTAS_FORA_DO_MENU). Um parent em
 * circulo, um papel inexistente ou duas entradas para o mesmo path travavam a
 * lateral/breadcrumb so quando um usuario reclamasse — aqui isso reprova.
 */
describe('route-config valida a si mesma (item 461)', () => {
  it('nenhum path aparece duas vezes na config', () => {
    const contagem = new Map<string, number>();
    for (const rota of routeConfig) contagem.set(rota.path, (contagem.get(rota.path) ?? 0) + 1);
    const repetidos = [...contagem].filter(([, n]) => n > 1).map(([path]) => path);
    expect(repetidos).toEqual([]);
  });

  it('todo parent aponta para rota existente e nao forma ciclo', () => {
    const problemas: string[] = [];
    for (const rota of routeConfig) {
      const vistos = new Set<string>([rota.path]);
      let pai = rota.parent;
      while (pai) {
        if (!rotaPorPath(pai)) {
          problemas.push(`${rota.path} -> parent inexistente ${pai}`);
          break;
        }
        if (vistos.has(pai)) {
          problemas.push(`${rota.path} -> ciclo em ${pai}`);
          break;
        }
        vistos.add(pai);
        pai = rotaPorPath(pai)?.parent;
      }
    }
    expect(problemas).toEqual([]);
  });

  it('requiredRole da config e um papel conhecido e nao subiu de nivel por engano', () => {
    const invalidos = routeConfig
      .filter((rota) => rota.requiredRole && !ROLE_ORDER.includes(rota.requiredRole))
      .map((rota) => `${rota.path}: ${rota.requiredRole}`);
    expect(invalidos).toEqual([]);

    // Menu e a fonte do papel: filha nunca pode ser mais aberta que o pai, senao
    // o pai bloqueia a filha na lateral.
    const nivel = (papel?: string) =>
      papel ? ROLE_ORDER.indexOf(papel as (typeof ROLE_ORDER)[number]) : -1;
    const afrouxadas = routeConfig
      .filter((rota) => rota.parent && rota.requiredRole)
      .filter((rota) => {
        const pai = rotaPorPath(rota.parent!);
        if (!pai?.requiredRole) return false;
        return nivel(rota.requiredRole) < nivel(pai.requiredRole);
      })
      .map((rota) => `${rota.path} (${rota.requiredRole}) sob ${rota.parent} (${rotaPorPath(rota.parent!)?.requiredRole})`);
    expect(afrouxadas).toEqual([]);
  });

  it('todo item do menu tem rota no App.tsx', () => {
    const internas = new Set(rotasInternasDoApp());
    const fantasmas = routeConfig.filter((r) => r.menu && !internas.has(r.path)).map((r) => r.path);
    expect(fantasmas).toEqual([]);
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
