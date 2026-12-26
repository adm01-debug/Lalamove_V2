// Regressao de 26/12/2026: `w-85` nao existe na escala do Tailwind, entao o
// MapHUD e o MapHistoryPanel ficavam sem nenhuma largura (nenhuma regra
// `.w-85` era gerada no CSS). Classes de largura/altura fora da escala somem
// em silencio no build, por isso este teste varre o src/ a procura delas.
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { describe, expect, it } from "vitest";

// Escala de espacamento padrao do Tailwind 3 (valores inteiros e as fracoes).
const ESCALA = new Set([
  "0", "0.5", "1", "1.5", "2", "2.5", "3", "3.5", "4", "5", "6", "7", "8", "9",
  "10", "11", "12", "14", "16", "20", "24", "28", "32", "36", "40", "44", "48",
  "52", "56", "60", "64", "72", "80", "96",
]);

function arquivosDeComponente(): string[] {
  return execFileSync("git", ["ls-files", "src/**/*.tsx", "src/**/*.ts"], {
    encoding: "utf8",
  })
    .split("\n")
    .filter(Boolean)
    // O proprio guarda cita `w-85` no comentario e no teste de regressao.
    .filter((arquivo) => arquivo !== "src/lib/tailwindEscalaValida.test.ts");
}

describe("classes de largura/altura dentro da escala do Tailwind", () => {
  it("nenhum w-<n> ou h-<n> fora da escala (viram no-op no CSS)", () => {
    const foraDaEscala: string[] = [];
    for (const arquivo of arquivosDeComponente()) {
      // eslint-disable-next-line security/detect-non-literal-fs-filename -- caminhos vem de `git ls-files`, nao de entrada do usuario
      const conteudo = readFileSync(arquivo, "utf8");
      for (const [classe, valor] of conteudo.matchAll(/\b(?:min-|max-)?[wh]-(\d+\.\d+|\d+)\b/g)) {
        if (!ESCALA.has(valor)) {
          foraDaEscala.push(`${arquivo}: ${classe}`);
        }
      }
    }
    expect(foraDaEscala).toEqual([]);
  });
});

describe("viewport habilita o safe-area do iOS", () => {
  it("index.html declara viewport-fit=cover", () => {
    // Sem isso, `env(safe-area-inset-*)` resolve 0 e os utilitarios
    // .safe-area-top/.safe-area-bottom (Header, MobileBottomNav) nao fazem nada.
    expect(readFileSync("index.html", "utf8")).toContain("viewport-fit=cover");
  });
});
