import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

// Etapa 121: os pares de cor do tema precisam passar WCAG AA (4.5:1) para texto.
// A conta e a mesma da norma: HSL -> sRGB -> luminancia relativa -> razao de contraste.
// Guarda para que um ajuste de tema nao reintroduza texto ilegivel sem ninguem notar.

const CSS = readFileSync(join(process.cwd(), "src", "index.css"), "utf8");

function bloco(prefixo: string): Map<string, [number, number, number]> {
  let inicio = CSS.indexOf(prefixo);
  if (inicio < 0) throw new Error(`bloco ${prefixo} nao encontrado em src/index.css`);
  // O arquivo tem mais de um ":root" (o primeiro so define sombras/anulacoes);
  // o tema de verdade e o bloco que declara --foreground.
  while (inicio >= 0) {
    const fim = CSS.indexOf("}", inicio);
    const tokens = new Map<string, [number, number, number]>();
    for (const linha of CSS.slice(inicio, fim).split("\n")) {
      const achado = linha.match(/--([a-z-]+):\s*(\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)%\s+(\d+(?:\.\d+)?)%/);
      if (!achado) continue;
      tokens.set(achado[1], [Number(achado[2]), Number(achado[3]), Number(achado[4])]);
    }
    if (tokens.has("foreground")) return tokens;
    inicio = CSS.indexOf(prefixo, inicio + 1);
  }
  throw new Error(`bloco ${prefixo} sem --foreground em src/index.css`);
}

function luminancia([h, s, l]: [number, number, number]): number {
  const [r, g, b] = hslParaRgb(h, s, l);
  const canal = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * canal(r) + 0.7152 * canal(g) + 0.0722 * canal(b);
}

function hslParaRgb(h: number, s: number, l: number): [number, number, number] {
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

function contraste(a: [number, number, number], b: [number, number, number]): number {
  const la = luminancia(a);
  const lb = luminancia(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

function round(n: number): number {
  return Math.round(n * 100) / 100;
}

const PAIRS: Array<[string, string]> = [
  ["foreground", "background"],
  ["foreground", "card"],
  ["muted-foreground", "background"],
  ["muted-foreground", "card"],
  ["muted-foreground", "muted"],
  ["muted-foreground", "secondary"],
  ["secondary-foreground", "secondary"],
  ["primary-foreground", "primary"],
  ["accent-foreground", "accent"],
  ["destructive-foreground", "destructive"],
  ["success-foreground", "success"],
  ["warning-foreground", "warning"],
  ["info-foreground", "info"],
  ["success-text", "background"],
  ["warning-text", "background"],
];

describe.each([
  ["claro", ":root {"],
  ["escuro", ".dark {"],
])("contraste AA no tema %s (etapa 121)", (_nome, prefixo) => {
  const tokens = bloco(prefixo);

  it("todo par de texto declarado no tema existe", () => {
    for (const [fg, bg] of PAIRS) {
      expect(tokens.has(fg), `${fg} ausente`).toBe(true);
      expect(tokens.has(bg), `${bg} ausente`).toBe(true);
    }
  });

  it.each(PAIRS)("%s sobre %s chega a 4.5:1", (fg, bg) => {
    const razao = contraste(tokens.get(fg)!, tokens.get(bg)!);
    expect(round(razao)).toBeGreaterThanOrEqual(4.5);
  });
});