import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const ler = (rel: string) => readFileSync(resolve(process.cwd(), rel), 'utf8');

describe('UX-087: retorno visual de clique nos itens de navegacao', () => {
  it.each([
    'src/components/layout/Sidebar.tsx',
    'src/components/layout/MobileSidebar.tsx',
  ])('%s tem active:scale no link do item e respeita motion-reduce', (arquivo) => {
    const fonte = ler(arquivo);
    expect(fonte).toMatch(/active:scale-\[0\.98\]/);
    expect(fonte).toContain('motion-reduce:transition-none');
  });

  it('as migalhas tambem afundam no clique', () => {
    const fonte = ler('src/components/ui/smart-breadcrumbs.tsx');
    expect(fonte).toContain('active:scale-[0.98]');
  });
});

describe('UX-088: h1 sem gradiente e legivel em alto contraste', () => {
  it('o titulo da pagina usa text-foreground em vez de bg-clip-text/text-transparent', () => {
    const fonte = ler('src/components/layout/Header.tsx');
    const h1 = fonte.slice(fonte.indexOf('data-titulo-da-rota'));
    const classe = h1.slice(0, h1.indexOf('>'));
    expect(classe).toContain('text-foreground');
    expect(classe).not.toContain('bg-gradient');
    expect(classe).not.toContain('bg-clip-text');
    expect(classe).not.toContain('text-transparent');
  });
});
