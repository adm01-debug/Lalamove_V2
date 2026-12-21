import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * Item 489 (WCAG 1.4.3 AA): prova que os rotulos do menu inferior mobile
 * (text-xs, portanto texto normal -> minimo 4,5:1) passam de contraste nos
 * dois temas. Le os tokens reais de src/index.css para falhar se alguem
 * escurecer o fundo ou clarear demais o texto inativo/ativo.
 */
const css = readFileSync(resolve(process.cwd(), 'src/index.css'), 'utf8');
const nav = readFileSync(resolve(process.cwd(), 'src/components/layout/MobileBottomNav.tsx'), 'utf8');

function tokensDoBloco(seletor: string): Record<string, [number, number, number]> {
  let pos = css.indexOf(seletor);
  while (pos >= 0) {
    const bloco = css.slice(pos, css.indexOf('}', pos));
    const tokens: Record<string, [number, number, number]> = {};
    for (const m of bloco.matchAll(/--([\w-]+):\s*(\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)%\s+(\d+(?:\.\d+)?)%/g)) {
      tokens[m[1]] = [Number(m[2]), Number(m[3]), Number(m[4])];
    }
    if (tokens.background && tokens['muted-foreground'] && tokens.primary) return tokens;
    pos = css.indexOf(seletor, pos + seletor.length);
  }
  throw new Error(`bloco de tokens ${seletor} nao encontrado em src/index.css`);
}

function luminancia([h, s, l]: [number, number, number]): number {
  const sat = s / 100;
  const light = l / 100;
  const c = (1 - Math.abs(2 * light - 1)) * sat;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = light - c / 2;
  const [r, g, b] =
    h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  const canal = (v: number) => {
    const linear = v + m;
    return linear <= 0.03928 ? linear / 12.92 : ((linear + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * canal(r) + 0.7152 * canal(g) + 0.0722 * canal(b);
}

function contraste(a: [number, number, number], b: [number, number, number]): number {
  const la = luminancia(a);
  const lb = luminancia(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

describe.each([
  ['claro', ':root'],
  ['escuro', '.dark'],
])('contraste AA do menu inferior mobile — tema %s (item 489)', (_tema, seletor) => {
  const tokens = tokensDoBloco(seletor);

  it('rotulo inativo (muted-foreground sobre background) atinge 4,5:1', () => {
    expect(contraste(tokens['muted-foreground'], tokens['background'])).toBeGreaterThanOrEqual(4.5);
  });

  it('rotulo ativo (primary sobre background) atinge 4,5:1', () => {
    expect(contraste(tokens['primary'], tokens['background'])).toBeGreaterThanOrEqual(4.5);
  });
});

describe('MobileBottomNav usa os tokens comprovados (item 489)', () => {
  it('a barra tem fundo background e os itens alternam primary / muted-foreground', () => {
    expect(nav).toContain('bg-background/95');
    expect(nav).toContain('"text-primary" : "text-muted-foreground"');
  });
});
