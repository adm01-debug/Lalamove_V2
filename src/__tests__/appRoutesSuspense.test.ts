import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * Etapa 196 (M-101): a rota catch-all usa NotFound, que é `lazyWithRetry`.
 * Componente lazy sem Suspense ancestral faz o React lançar erro e o usuário vê
 * o ErrorBoundary ("Ops! Algo deu errado") em vez do 404.
 */
const appSource = readFileSync(resolve(process.cwd(), 'src/App.tsx'), 'utf8');

describe('App.tsx — toda rota lazy tem Suspense (M-101)', () => {
  it('a rota catch-all envolve NotFound no SuspenseWrapper', () => {
    const route = appSource.match(/<Route path="\*" element=\{([^}]*)\}/)?.[1] ?? '';
    expect(route).toContain('<SuspenseWrapper>');
    expect(route).toContain('<NotFound />');
  });

  it('nenhuma rota do arquivo monta um componente lazy sem SuspenseWrapper', () => {
    const lazyNames = [...appSource.matchAll(/^const (\w+) = lazyWithRetry\(/gm)].map((m) => m[1]);
    expect(lazyNames.length).toBeGreaterThan(0);

    const routes = [...appSource.matchAll(/<Route path="[^"]*" element=\{([\s\S]*?)\} \/>/g)].map((m) => m[1]);
    const bare = routes.filter(
      (element) =>
        !element.includes('<SuspenseWrapper>') && lazyNames.some((name) => new RegExp(`<${name} />`).test(element)),
    );
    expect(bare).toEqual([]);
  });
});

/**
 * Etapa 175: o cartao "Esta tela falhou" existia em `ErrorBoundary` (prop `scope`)
 * e tinha teste proprio, mas nenhuma rota passava `scope` — o boundary de rota
 * nunca era usado e um erro numa pagina derrubava a app inteira.
 */
describe('App.tsx — boundary por rota dentro do SuspenseWrapper (etapa 175)', () => {
  const wrapper = appSource.match(/function SuspenseWrapper\([\s\S]*?\n}/)?.[0] ?? '';

  it('o SuspenseWrapper envolve o Suspense num ErrorBoundary com scope', () => {
    expect(wrapper).not.toBe('');
    expect(wrapper).toContain('<ErrorBoundary');
    expect(wrapper).toMatch(/scope=\{/);
    expect(wrapper).toContain('<Suspense');
  });

  it('o boundary remonta ao trocar de rota para o erro nao grudar', () => {
    expect(wrapper).toMatch(/key=\{pathname\}/);
  });

  it('item 483: o Voltar do cartao de erro leva para o pai da rota, nao recarrega', () => {
    expect(wrapper).toContain('aoVoltar={() => navigate(destino)}');
    expect(wrapper).toContain('destinoDeVoltar(pathname, anterior)');
    expect(wrapper).toContain('Voltar para ${rotulo}');
  });
});
