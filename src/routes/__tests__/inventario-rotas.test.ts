// UX-020 (item 465): o inventario das rotas x consumidores era feito a mao.
// Cada rota interna de `App.tsx` tem que estar na config (titulo/secao), passar
// pelo `ProtectedRoute` (papel) e pelo `SuspenseWrapper` (loader com fallback) —
// este teste percorre as 57 rotas e cobra os tres por rota.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { rotaPorPath, ALIASES_DE_ROTA, breadcrumbDoPath } from '../route-config';
import { tituloDaPagina } from '@/components/layout/AppLayout';

const appSrc = readFileSync(resolve(__dirname, '../../App.tsx'), 'utf8');

/** Rotas publicas ficam fora do `ProtectedRoute` e nao tem titulo de menu. */
const ROTAS_PUBLICAS = new Set(['/auth', '/forgot-password', '/reset-password', '/mfa-verify', '/mfa-enroll', '/unauthorized']);

interface RotaDoApp {
  path: string;
  redirect: boolean;
  protegida: boolean;
  comLoader: boolean;
}

function rotasDoApp(fonte: string): RotaDoApp[] {
  const rotas: RotaDoApp[] = [];
  for (const linha of fonte.split('\n')) {
    const m = linha.match(/<Route\s+path="([^"]+)"/);
    if (!m) continue;
    const path = m[1];
    if (path === '*' || path.endsWith('/*')) continue;
    rotas.push({
      path,
      redirect: /<Navigate\b/.test(linha),
      protegida: linha.includes('<ProtectedRoute'),
      comLoader: linha.includes('<SuspenseWrapper>'),
    });
  }
  return rotas;
}

const ROTAS = rotasDoApp(appSrc);
const INTERNAS = ROTAS.filter((r) => r.protegida);

describe('ux-020 — inventario de rotas x consumidores', () => {
  it('o parser encontra as rotas reais (nao pode passar em vazio)', () => {
    expect(ROTAS.length).toBeGreaterThanOrEqual(55);
    expect(INTERNAS.length).toBeGreaterThan(45);
    expect(ROTAS.filter((r) => ROTAS_PUBLICAS.has(r.path))).toHaveLength(6);
  });

  describe.each(ROTAS.map((r) => [r.path, r] as const))('rota %s', (path, rota) => {
    it('tem linha na config de rotas', () => {
      if (ALIASES_DE_ROTA[path]) {
        // Alias so redireciona; quem precisa de config e o destino canonico.
        expect(rota.redirect).toBe(true);
        expect(rotaPorPath(ALIASES_DE_ROTA[path])).toBeDefined();
        return;
      }
      if (ROTAS_PUBLICAS.has(path)) {
        expect(rotaPorPath(path)).toBeUndefined();
        return;
      }
      const config = rotaPorPath(path);
      expect(config, `${path} falta em route-config`).toBeDefined();
      // Rota interna sempre aparece no menu ou declara o parent a mao
      // (ROTAS_FORA_DO_MENU): e o que faz a lateral acender e o Voltar subir.
      expect(config!.menu || !!config!.parent, `${path} sem menu nem parent`).toBe(true);
      expect(config!.label.trim()).not.toBe('');
    });

    it('tem titulo de cabecalho proprio e breadcrumb que termina nela', () => {
      if (ROTAS_PUBLICAS.has(path) || ALIASES_DE_ROTA[path]) return;
      const { title } = tituloDaPagina(path);
      expect(title.trim(), `${path} sem titulo`).not.toBe('');
      if (path !== '/') expect(title).not.toBe('Dashboard');
      const trilha = breadcrumbDoPath(path);
      expect(trilha[trilha.length - 1]?.path).toBe(path);
    });

    it('carrega pelo SuspenseWrapper (loader por rota) e por dentro da protecao de papel', () => {
      if (ROTAS_PUBLICAS.has(path)) {
        expect(rota.protegida).toBe(false);
        expect(rota.comLoader).toBe(true);
        return;
      }
      if (rota.redirect) {
        expect(rota.comLoader).toBe(false);
        return;
      }
      expect(rota.protegida, `${path} fora do ProtectedRoute`).toBe(true);
      expect(rota.comLoader, `${path} sem SuspenseWrapper`).toBe(true);
    });

    it('o papel exigido pela config bate com o do App.tsx', () => {
      if (!rota.protegida) return;
      const m = appSrc.split('\n').find((l) => l.includes(`path="${path}"`))?.match(/requiredRole="([^"]+)"/);
      const doApp = m?.[1];
      // Sem `requiredRole` na config a rota vale para qualquer papel (viewer e o
      // nivel minimo em roleHierarchy), entao ausencia equivale a viewer.
      const daConfig = rotaPorPath(path)?.requiredRole ?? 'viewer';
      if (!doApp) return;
      expect(daConfig, `${path}: App exige ${doApp} e a config tem ${daConfig}`).toBe(doApp);
    });
  });
});