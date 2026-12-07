/**
 * Contraste WCAG calculado a partir dos tokens HSL do tema (h s% l%).
 * Serve para teste: garante que um ajuste de cor nao reintroduza texto
 * ou borda ilegivel sem ninguem notar.
 */

export type Hsl = [number, number, number];

export function hslParaRgb(h: number, s: number, l: number): [number, number, number] {
  const sat = s / 100;
  const luz = l / 100;
  const c = (1 - Math.abs(2 * luz - 1)) * sat;
  const hLinha = h / 60;
  const x = c * (1 - Math.abs((hLinha % 2) - 1));
  const m = luz - c / 2;
  const base: [number, number, number] =
    hLinha < 1 ? [c, x, 0]
    : hLinha < 2 ? [x, c, 0]
    : hLinha < 3 ? [0, c, x]
    : hLinha < 4 ? [0, x, c]
    : hLinha < 5 ? [x, 0, c]
    : [c, 0, x];
  return [base[0] + m, base[1] + m, base[2] + m];
}

function luminancia([h, s, l]: Hsl): number {
  const [r, g, b] = hslParaRgb(h, s, l);
  const canal = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * canal(r) + 0.7152 * canal(g) + 0.0722 * canal(b);
}

/** Razao de contraste WCAG entre dois tokens HSL (1 a 21). */
export function contraste(a: Hsl, b: Hsl): number {
  const la = luminancia(a);
  const lb = luminancia(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

const TOKEN = /--([a-z-]+):\s*(\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)%\s+(\d+(?:\.\d+)?)%/;

/** Le os tokens --x: h s% l% de um trecho de CSS. */
export function parseTokens(trecho: string): Map<string, Hsl> {
  const tokens = new Map<string, Hsl>();
  for (const linha of trecho.split('\n')) {
    const achado = linha.match(TOKEN);
    if (achado) tokens.set(achado[1], [Number(achado[2]), Number(achado[3]), Number(achado[4])]);
  }
  return tokens;
}

/** Trecho de CSS entre a abertura do seletor e o } que a fecha. */
export function bloco(seletor: string, css: string, deslocamento = 0): string {
  const inicio = css.indexOf(seletor, deslocamento);
  if (inicio < 0) throw new Error('seletor ' + seletor + ' nao encontrado');
  let nivel = 0;
  for (let i = css.indexOf('{', inicio); i < css.length; i++) {
    if (css[i] === '{') nivel++;
    else if (css[i] === '}') {
      nivel--;
      if (nivel === 0) return css.slice(css.indexOf('{', inicio) + 1, i);
    }
  }
  throw new Error('seletor ' + seletor + ' sem fechamento');
}
