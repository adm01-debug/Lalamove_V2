import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

/**
 * Etapa 502: toda <img> precisa de dimensoes e carregamento explicito, senao o
 * layout salta durante o carregamento (CLS) e a imagem entra na fila critica.
 */
const ROOT = join(process.cwd(), "src");

function arquivosTsx(dir: string): string[] {
  return readdirSync(dir).flatMap((nome) => {
    const caminho = join(dir, nome);
    if (statSync(caminho).isDirectory()) return arquivosTsx(caminho);
    return caminho.endsWith(".tsx") ? [caminho] : [];
  });
}

const IMG = /<img\b((?:[^<>{}]|\{[^{}]*\})*)>/g;

describe("imagens com dimensoes e carregamento explicito (etapa 502)", () => {
  it("todas as <img> declaram width, height, loading e decoding", () => {
    const problemas: string[] = [];
    for (const arquivo of arquivosTsx(ROOT)) {
      if (arquivo.includes("__tests__") || arquivo.endsWith(".test.tsx")) continue;
      const conteudo = readFileSync(arquivo, "utf8");
      for (const achado of conteudo.matchAll(IMG)) {
        const attrs = achado[1];
        const faltando = ["width=", "height=", "loading=", "decoding="].filter((a) => !attrs.includes(a));
        if (faltando.length > 0) {
          problemas.push(`${arquivo.replace(ROOT, "src")}: falta ${faltando.join(", ")}`);
        }
      }
    }
    expect(problemas).toEqual([]);
  });
});
