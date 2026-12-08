import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

// Etapas 129, 130 e 131: guardas para o que nao pode voltar.
// - toda <img> precisa de alt (significativo ou vazio quando decorativa);
// - nada de tabIndex positivo (quebra a ordem natural de tabulacao);
// - nada de maximum-scale/user-scalable=no (impede o zoom por pinca).

const SRC = join(process.cwd(), "src");

function listarTsx(dir: string): string[] {
  return readdirSync(dir).flatMap((nome) => {
    const caminho = join(dir, nome);
    if (statSync(caminho).isDirectory()) return listarTsx(caminho);
    return caminho.endsWith(".tsx") ? [caminho] : [];
  });
}

function linhasCom(regex: RegExp): string[] {
  return listarTsx(SRC).flatMap((caminho) => {
    const conteudo = readFileSync(caminho, "utf8");
    return conteudo
      .split("\n")
      .map((linha, indice) => ({ linha, numero: indice + 1 }))
      .filter(({ linha }) => regex.test(linha))
      .map(({ linha, numero }) => `${caminho.replace(SRC, "src")}:${numero} ${linha.trim()}`);
  });
}

describe("etapas 129/130/131 - guardas de acessibilidade estatica", () => {
  it("nenhum tabIndex positivo em src", () => {
    expect(linhasCom(/tabIndex=\{[1-9]/)).toEqual([]);
  });

  it("nenhum autoFocus em src (etapa 116: foco programatico via useFocusOnMount)", () => {
    expect(linhasCom(/\bautoFocus\b/)).toEqual([]);
  });

  it("toda <img> tem alt, inclusive multilinha", () => {
    const semAlt = listarTsx(SRC).flatMap((caminho) => {
      const conteudo = readFileSync(caminho, "utf8");
      return [...conteudo.matchAll(/<img\b((?:[^<>{}]|\{[^{}]*\})*)>/g)]
        .filter((ocorrencia) => !/alt=/.test(ocorrencia[1]))
        .map((ocorrencia) => {
          const numero = conteudo.slice(0, ocorrencia.index).split("\n").length;
          return `${caminho.replace(SRC, "src")}:${numero}`;
        });
    });
    expect(semAlt).toEqual([]);
  });

  it("nenhuma fonte abaixo de 12 px via classe Tailwind", () => {
    // Etapa 120: abaixo de 12 px o texto deixa de ser legivel no celular.
    // Excecao documentada: os rotulos de anotacao do `sparkline` sao SVG de um
    // grafico de ~40 px de altura, com o mesmo numero escrito no cartao.
    expect(linhasCom(/text-\[(?:[0-9]|1[01])px\]/)).toEqual([]);
  });

  it("nenhuma fonte abaixo de 12 px via fontSize de grafico", () => {
    // Excecoes: rotulos do `sparkline` (SVG de ~40 px) e o `fontSize: 7` da
    // tabela exportada em PDF (`cellPadding`), que nao e tela.
    const pequenas = listarTsx(SRC).flatMap((caminho) => {
      const conteudo = readFileSync(caminho, "utf8");
      return conteudo
        .split("\n")
        .map((linha, indice) => ({ linha, numero: indice + 1 }))
        .filter(({ linha }) => /fontSize: (?:[0-9]|1[01])(?=[\s,}])/.test(linha) || /fontSize=\{(?:[0-9]|1[01])\}/.test(linha))
        .filter(({ linha }) => !/cellPadding/.test(linha) && !/fontSize="(?:[0-9]|1[01])"/.test(linha))
        .map(({ linha, numero }) => `${caminho.replace(SRC, "src")}:${numero} ${linha.trim()}`);
    });
    expect(pequenas).toEqual([]);
  });

  it("index.html permite zoom no celular", () => {
    const html = readFileSync(join(process.cwd(), "index.html"), "utf8");
    expect(html).not.toMatch(/maximum-scale/);
    expect(html).not.toMatch(/user-scalable\s*=\s*no/);
  });
});
