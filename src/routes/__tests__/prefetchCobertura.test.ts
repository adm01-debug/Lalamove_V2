import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { pageImports } from '../pageImports';
import { ROTAS_PUBLICAS, ROTAS_INTERNAS } from '../route-config';

/**
 * Item 605 (UX-008): o prefetch da tela tem que sair das rotas reais.
 *
 * Antes o mapa era paralelo ao `App.tsx` e ficou 20 telas atras: perfil,
 * contatos, operacoes Lalamove, configuracoes por integracao e relatorios
 * avancados abriam sem pre-carregamento. Este teste compara o mapa com as
 * rotas do `App.tsx` para o mapa nao voltar a divergir em silencio.
 */

const APP = readFileSync('src/App.tsx', 'utf-8');

const LAZY: Record<string, string> = Object.fromEntries(
  [...APP.matchAll(/const (\w+) = lazyWithRetry\(\(\) => import\(['"]([^'"]+)['"]\)/g)].map((m) => [m[1], m[2]]),
);

/**
 * Item 458 (UX-002): as rotas nascem das tabelas de `route-config`, entao o mapa
 * de chunks e lido das tabelas (fonte unica) em vez do `<Route>` do `App.tsx`.
 */
function rotasComChunk(): Record<string, string> {
  const rotas: Record<string, string> = {};
  for (const { path, componente } of [...ROTAS_PUBLICAS, ...ROTAS_INTERNAS]) {
    const modulo = LAZY[componente];
    if (modulo) rotas[path] = modulo.replace('./pages/', '@/pages/');
  }
  return rotas;
}

function caminhoDe(fn: () => Promise<unknown>): string | undefined {
  return /pages[/\\]([A-Za-z0-9_]+)/.exec(String(fn))?.[1];
}

describe('prefetch cobre todas as telas do App.tsx (item 605)', () => {
  it('toda rota publica com chunk proprio tem entrada em pageImports apontando o mesmo modulo', () => {
    const semPrefetch: string[] = [];
    for (const [path, modulo] of Object.entries(rotasComChunk())) {
      if (path === '/dashboard' || path === '/map') continue; // aliases redirecionam para a canonical
      const nome = /pages\/([A-Za-z0-9_]+)/.exec(modulo)?.[1];
      if (!pageImports[path] || caminhoDe(pageImports[path]) !== nome) {
        semPrefetch.push(`${path} -> ${modulo}`);
      }
    }
    expect(semPrefetch).toEqual([]);
  });

  it('o mapa nao guarda caminho que nao e rota do App.tsx', () => {
    // `*` e o catch-all do App.tsx (NotFound), que fica fora das tabelas de rota.
    const nomes = new Set(
      [...Object.values(rotasComChunk()), '@/pages/LiveMapPage', '@/pages/NotFound'].map(
        (m) => /pages\/([A-Za-z0-9_]+)/.exec(m)?.[1],
      ),
    );
    const orfas = Object.entries(pageImports)
      .filter(([, fn]) => !nomes.has(caminhoDe(fn) ?? ''))
      .map(([path]) => path);
    expect(orfas).toEqual([]);
  });

  it('os dois caminhos legados continuam pre-carregando a tela canonica', () => {
    expect(caminhoDe(pageImports['/map'])).toBe('LiveMapPage');
    expect(caminhoDe(pageImports['/live-map'])).toBe('LiveMapPage');
  });
});
