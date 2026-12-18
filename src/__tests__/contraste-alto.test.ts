import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { bloco, contraste, parseTokens, type Hsl } from "@/lib/wcag";

// Etapa 135: quando o sistema operacional pede mais contraste
// (`prefers-contrast: more`), borda, contorno de campo e texto secundario
// precisam subir de verdade. O modo manual (`data-high-contrast`) ja existia;
// esta guarda garante que o caminho do SO use os mesmos valores e que ambos
// cheguem a 7:1 no texto (AAA) e 3:1 nos contornos de componente.

const CSS = readFileSync(join(process.cwd(), "src", "index.css"), "utf8");

function tokensDoTema(seletor: string): Map<string, Hsl> {
  let deslocamento = 0;
  for (;;) {
    const trecho = bloco(seletor, CSS, deslocamento);
    const tokens = parseTokens(trecho);
    if (tokens.has("foreground")) return tokens;
    deslocamento = CSS.indexOf(seletor, deslocamento) + seletor.length;
  }
}

const MEDIA = bloco("@media (prefers-contrast: more)", CSS);
const CLARO_FORTE = parseTokens(bloco(":root {", MEDIA));
const ESCURO_FORTE = parseTokens(bloco(".dark {", MEDIA));

const BASE_CLARO = tokensDoTema(":root {");
const BASE_ESCURO = tokensDoTema(".dark {");

const sobreposicoes: Array<[string, string]> = [
  ["muted-foreground", "background"],
  ["muted-foreground", "muted"],
  ["muted-foreground", "card"],
];

const contornos: Array<[string, string]> = [
  ["border", "background"],
  ["border", "card"],
  ["input", "background"],
  ["input", "card"],
];

function razao(fg: string, bg: string, tokens: Map<string, Hsl>, base: Map<string, Hsl>): number {
  const cor = tokens.get(fg);
  const fundo = base.get(bg);
  if (!cor || !fundo) throw new Error(`token ${fg} ou ${bg} ausente`);
  return Math.round(contraste(cor, fundo) * 100) / 100;
}

describe("alto contraste pedido pelo sistema (etapa 135)", () => {
  it("o tema define tokens reforcados para prefers-contrast: more", () => {
    for (const tokens of [CLARO_FORTE, ESCURO_FORTE]) {
      expect(tokens.has("border"), "border ausente").toBe(true);
      expect(tokens.has("input"), "input ausente").toBe(true);
      expect(tokens.has("muted-foreground"), "muted-foreground ausente").toBe(true);
    }
  });

  it("o modo manual e o pedido do SO usam os mesmos valores (uma verdade so)", () => {
    const manualClaro = parseTokens(bloco("html[data-high-contrast='true']", CSS));
    const manualEscuro = parseTokens(bloco("html.dark[data-high-contrast='true']", CSS));

    for (const chave of ["border", "input", "muted-foreground"] as const) {
      expect(CLARO_FORTE.get(chave)).toEqual(manualClaro.get(chave));
      expect(ESCURO_FORTE.get(chave)).toEqual(manualEscuro.get(chave));
    }
  });

  it.each(sobreposicoes)("claro: %s sobre %s chega a 7:1", (fg, bg) => {
    expect(razao(fg, bg, CLARO_FORTE, BASE_CLARO)).toBeGreaterThanOrEqual(7);
  });

  it.each(sobreposicoes)("escuro: %s sobre %s chega a 7:1", (fg, bg) => {
    expect(razao(fg, bg, ESCURO_FORTE, BASE_ESCURO)).toBeGreaterThanOrEqual(7);
  });

  it.each(contornos)("claro: contorno %s sobre %s chega a 3:1", (fg, bg) => {
    expect(razao(fg, bg, CLARO_FORTE, BASE_CLARO)).toBeGreaterThanOrEqual(3);
  });

  it.each(contornos)("escuro: contorno %s sobre %s chega a 3:1", (fg, bg) => {
    expect(razao(fg, bg, ESCURO_FORTE, BASE_ESCURO)).toBeGreaterThanOrEqual(3);
  });
});

describe("forced-colors: alto contraste forcado do Windows (UX-113)", () => {
  const blocoForcado = bloco("@media (forced-colors: active)", CSS);

  it("existe a regra @media (forced-colors: active)", () => {
    expect(blocoForcado.length).toBeGreaterThan(0);
  });

  it("o item ativo da navegacao ganha contorno visivel", () => {
    expect(blocoForcado).toContain("[aria-current='page']");
    expect(blocoForcado).toMatch(/outline:\s*2px solid Highlight/);
  });

  it("desliga o desfoque (backdrop-filter) e as sombras", () => {
    expect(blocoForcado).toMatch(/backdrop-filter:\s*none !important/);
    expect(blocoForcado).toMatch(/box-shadow:\s*none !important/);
    expect(blocoForcado).toMatch(/filter:\s*none !important/);
  });
});
