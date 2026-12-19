import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const ler = (rel: string) => readFileSync(resolve(process.cwd(), rel), 'utf8');

/**
 * Item 474: em 768px o cabecalho nao podia comportar idioma completo (238px) +
 * nome do usuario (234px); o botao Voltar ficava com largura zero e o botao de
 * tema por cima dele. Abaixo do ponto em que os dois cabem de fato (~1700px) o
 * idioma vira icone e o nome some.
 *
 * Item 494: o corte em xl (1280) ainda deixava as acoes (Novo Pedido 155px +
 * Busca 288px + Sino 44px + Usuario 253px) mais o idioma completo (238px) acima
 * dos 1280 disponiveis; o titulo colapsava para 0px e quebrava letra a letra
 * (cabecalho de 717px no desktop 1280). Medido no navegador: com o corte em
 * 1280, `lastRight` = 1338 > 1280; a partir de 1700 tudo cabe.
 */
describe('Header em tablet — cabecalho sem sobreposicao (item 474)', () => {
  it('idioma completo e nome do usuario so aparecem quando ha largura para as acoes (~1700px)', () => {
    const header = ler('src/components/layout/Header.tsx');
    expect(header).toContain('<div className="hidden md:block min-[1700px]:hidden">');
    expect(header).toContain('<LanguageSelector variant="compact" />');
    expect(header).toContain('<div className="hidden min-[1700px]:block">');
    expect(header).not.toMatch(/className="hidden md:block">\s*<LanguageSelector \/>/);

    const user = ler('src/components/layout/HeaderUser.tsx');
    expect(user).toContain('className="text-right hidden min-[1700px]:block"');
    expect(user).not.toContain('text-right hidden md:block');
    // o corte em xl comprime o cabecalho (item 494): nao pode voltar.
    expect(header).not.toContain('<div className="hidden xl:block">');
    expect(user).not.toContain('text-right hidden xl:block');
  });

  it('o botao da conta nao repete o texto visivel no aria-label (label-content-name-mismatch)', () => {
    const user = ler('src/components/layout/HeaderUser.tsx');
    // axe (label-content-name-mismatch): nome e e-mail sao elementos separados, entao
    // qualquer aria-label concatenando os dois deixa o texto visivel fora do nome
    // acessivel. Nome e e-mail continuam visiveis e no leitor de tela (dentro do menu).
    expect(user).toContain('<span className="sr-only">Menu da conta</span>');
    expect(user).not.toContain('aria-label="Menu da conta"');
    expect(user).not.toMatch(/aria-label=\{`Menu da conta de/);
  });
});
