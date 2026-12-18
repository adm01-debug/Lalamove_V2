import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const ler = (rel: string) => readFileSync(resolve(process.cwd(), rel), 'utf8');

/**
 * Item 474: em 768px o cabecalho nao podia comportar idioma completo (238px) +
 * nome do usuario (234px); o botao Voltar ficava com largura zero e o botao de
 * tema por cima dele. Abaixo de xl (1280) o idioma vira icone e o nome some.
 */
describe('Header em tablet — cabecalho sem sobreposicao (item 474)', () => {
  it('idioma completo e nome do usuario so aparecem a partir de xl (1280)', () => {
    const header = ler('src/components/layout/Header.tsx');
    expect(header).toContain('<div className="hidden md:block xl:hidden">');
    expect(header).toContain('<LanguageSelector variant="compact" />');
    expect(header).toContain('<div className="hidden xl:block">');
    expect(header).not.toMatch(/className="hidden md:block">\s*<LanguageSelector \/>/);

    const user = ler('src/components/layout/HeaderUser.tsx');
    expect(user).toContain('className="text-right hidden xl:block"');
    expect(user).not.toContain('text-right hidden md:block');
  });

  it('o botao da conta tem nome acessivel que inclui o texto visivel (label-content-name-mismatch)', () => {
    const user = ler('src/components/layout/HeaderUser.tsx');
    // axe (label-content-name-mismatch): o texto visivel normalizado e "nome email";
    // um separador entre eles (ex.: parenteses) faz o nome acessivel nao conter o visivel.
    expect(user).toContain("getDisplayName(user) ?? 'Usuário'} ${user?.email || 'user@email.com'}`}");
    expect(user).not.toMatch(/aria-label=\{`Menu da conta de[^`]*\(\$\{user\?\.email/);
  });
});
