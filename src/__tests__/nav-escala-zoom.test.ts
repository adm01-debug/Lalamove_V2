import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * UX-111: com zoom 200% e fonte ampliada a navegacao nao pode cortar. Altura fixa
 * (`h-14 md:h-16`, `h-16`) estourava o rotulo; `truncate` escondia o nome da tela.
 * Este teste impede que a altura fixa volte.
 */
const ROOT = join(process.cwd(), 'src');
const ler = (caminho: string) => readFileSync(join(ROOT, caminho), 'utf8');

describe('navegacao escala com fonte ampliada (UX-111)', () => {
  it('o cabecalho usa min-h em vez de altura fixa', () => {
    const fonte = ler('components/layout/Header.tsx');
    expect(fonte).toContain('min-h-[var(--header-h)]');
    expect(fonte).not.toMatch(/min-h-14\b/);
    expect(fonte).not.toMatch(/justify-between h-14 md:h-16/);
  });

  it('o titulo do cabecalho quebra linha em vez de truncar', () => {
    const fonte = ler('components/layout/Header.tsx');
    expect(fonte).toContain('break-words leading-tight');
    expect(fonte).not.toMatch(/font-bold text-foreground truncate/);
  });

  it('a barra inferior usa min-h em vez de altura fixa', () => {
    const fonte = ler('components/layout/MobileBottomNav.tsx');
    expect(fonte).toContain('min-h-16');
    expect(fonte).not.toMatch(/justify-around h-16 px-2/);
  });

  it('o rotulo da barra inferior quebra em vez de truncar', () => {
    const fonte = ler('components/layout/MobileBottomNav.tsx');
    expect(fonte).toContain('break-words');
    expect(fonte).toContain('leading-tight');
    expect(fonte).not.toMatch(/text-xs mt-0\.5 font-medium truncate/);
  });

  // Item 494: `break-words` sozinho num bloco que pode encolher ate 0px quebra
  // letra a letra (cabecalho de 717px no desktop). O bloco do titulo precisa de
  // largura minima, senao a coluna volta a sumir.
  it('o bloco do titulo tem largura minima para nao colapsar', () => {
    const fonte = ler('components/layout/Header.tsx');
    const bloco = fonte.match(/<div className="(min-w-\[[^\]]+\][^"]*)">\s*\n\s*<h1/);
    expect(bloco).not.toBeNull();
    expect(bloco![1]).toMatch(/min-w-\[\d+rem\]/);
    expect(bloco![1]).toMatch(/max-w-/);
  });
});
