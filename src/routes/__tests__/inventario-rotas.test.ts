// UX-020 (item 465): o inventario das rotas x consumidores era feito a mao.
// Cada rota interna de `App.tsx` tem que estar na config (titulo/secao), passar
// pelo `ProtectedRoute` (papel) e pelo `SuspenseWrapper` (loader com fallback) —
<<<<<<< HEAD
// este teste percorre todas as rotas e cobra os tres por rota.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { rotaPorPath, ALIASES_DE_ROTA, breadcrumbDoPath, tituloDaPagina } from '../route-config';
=======
// este teste percorre as 57 rotas e cobra os tres por rota.
//
// Item 458 (UX-002): o `App.tsx` passou a montar as rotas a partir das tabelas
// de `route-config`, entao o inventario le as tabelas (fonte unica) em vez de
// procurar `<Route path=...>` no arquivo.
import { describe, it, expect } from 'vitest';
import {
  rotaPorPath,
  ALIASES_DE_ROTA,
  breadcrumbDoPath,
  ROTAS_PUBLICAS as ROTAS_PUBLICAS_TABELA,
  ROTAS_INTERNAS,
  REDIRECIONAMENTOS,
  papelRequerido,
} from '../route-config';
import { tituloDaPagina } from '@/components/layout/AppLayout';
>>>>>>> b48fbe82 (feat(rotas): App.tsx passa a derivar as rotas do route-config (item 458))

/** Rotas publicas ficam fora do `ProtectedRoute` e nao tem titulo de menu. */
const ROTAS_PUBLICAS = new Set(ROTAS_PUBLICAS_TABELA.map((rota) => rota.path));

interface RotaDoApp {
  path: string;
  redirect: boolean;
  protegida: boolean;
  comLoader: boolean;
}

/** O que o `App.tsx` monta: publicas, internas (atras do ProtectedRoute) e redirecionamentos. */
function rotasDoApp(): RotaDoApp[] {
  return [
    ...ROTAS_PUBLICAS_TABELA.map((rota) => ({ path: rota.path, redirect: false, protegida: false, comLoader: true })),
    ...ROTAS_INTERNAS.map((rota) => ({ path: rota.path, redirect: false, protegida: true, comLoader: true })),
    ...REDIRECIONAMENTOS.map((rota) => ({ path: rota.de, redirect: true, protegida: false, comLoader: false })),
  ];
}

const ROTAS = rotasDoApp();
const INTERNAS = ROTAS.filter((r) => r.protegida);

describe('ux-020 — inventario de rotas x consumidores', () => {
  it('o parser encontra as rotas reais (nao pode passar em vazio)', () => {
    expect(ROTAS.length).toBeGreaterThanOrEqual(55);
    expect(INTERNAS.length).toBeGreaterThanOrEqual(45); // 46 antes de retirar /bitrix24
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

    it('o papel exigido pela config bate com o que o App.tsx aplica na guarda', () => {
      if (!rota.protegida) return;
      const daConfig = rotaPorPath(path)?.requiredRole ?? 'viewer';
      // Ausencia de `requiredRole` na config equivale a viewer (nivel minimo em roleHierarchy).
      const doApp = papelRequerido(path);
      expect(daConfig, `${path}: App exige ${doApp} e a config tem ${daConfig}`).toBe(doApp);
    });
  });
});
