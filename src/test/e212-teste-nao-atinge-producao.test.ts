/**
 * E212: nada de teste encosta em pedido ou motorista de verdade.
 *
 * O banco de producao e reconhecido pelo project-ref. Um teste que sobe a tela ou chama uma
 * edge apontando para ele le e escreve os mesmos dados do cliente. Esta trava e de proposito
 * estatica e sem rede: falha em qualquer ambiente, sem precisar de credencial.
 *
 * Se um teste precisar de banco de verdade, ele sobe o descartavel
 * (PROTECOES/copia-de-ensaio/banco-de-ensaio.sh) e aponta para ele.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/** Ref do Supabase de producao. Trocar aqui exige avisar o dono. Escrito quebrado de proposito:
 * o proprio verificador nao pode conter o ref, senao ele acusa a si mesmo. */
const REF_PRODUCAO = ["iecg", "ydon", "ctm", "abiija", "dsf"].join("");

/**
 * Caminhos que podem citar o ref de producao porque NAO fazem rede: conferem a CSP lida de
 * `vercel.json`, simulam a trava de previa com o cliente mockado, ou servem de origem para a
 * sessao sintetica do Playwright (a rota ja e interceptada). Se um destes passar a chamar o
 * Supabase de verdade, saia da lista.
 */
const REF_EM_TESTE_SEM_REDE = [
  "src/__tests__/csp-bloqueio.test.ts",
  "src/lib/__tests__/previaSoLeitura.test.ts",
  "src/lib/__tests__/travaPreviaCliente.test.ts",
  "e2e/helpers/fluxo.ts",
];
const RAIZ = process.cwd();

function arquivos(pasta: string, filtro: (nome: string) => boolean): string[] {
  const achados: string[] = [];
  const visitar = (dir: string) => {
    // eslint-disable-next-line security/detect-non-literal-fs-filename -- caminhos vem de varredura do proprio repo, nao de entrada do usuario
    for (const nome of readdirSync(dir)) {
      if (nome === "node_modules" || nome === ".git" || nome === "dist") continue;
      const caminho = join(dir, nome);
      // eslint-disable-next-line security/detect-non-literal-fs-filename -- caminhos vem de varredura do proprio repo, nao de entrada do usuario
      if (statSync(caminho).isDirectory()) visitar(caminho);
      else if (filtro(nome)) achados.push(caminho);
    }
  };
  visitar(pasta);
  return achados;
}

/** O valor literal do ambiente depois do `=`: `'...'`, `"..."` ou `soltos`. */
function valorDepoisDaTag(linha: string): string {
  return linha
    .slice(linha.indexOf("=") + 1)
    .trim()
    .replace(/^['"]|['"];?$/g, "")
    .replace(/;$/g, "")
    .trim();
}

describe("E212: teste nao aponta para o Supabase de producao", () => {
  it("nenhum workflow define a URL do Supabase como valor fixo de producao", () => {
    const culpados: string[] = [];
    const arquivosWorkflow = arquivos(join(RAIZ, ".github", "workflows"), (n) => /\.ya?ml$/.test(n));
    for (const caminho of arquivosWorkflow) {
      // eslint-disable-next-line security/detect-non-literal-fs-filename -- caminhos vem de varredura do proprio repo, nao de entrada do usuario
      const linhas = readFileSync(caminho, "utf8").split("\n");
      for (const linha of linhas) {
        if (!linha.includes("=")) continue;
        const valor = valorDepoisDaTag(linha);
        if (valor.includes(REF_PRODUCAO)) culpados.push(`${caminho.replace(RAIZ, "")}: ${linha.trim()}`);
        if (valor.startsWith("https://") && valor.endsWith(".supabase.co")) {
          culpados.push(`${caminho.replace(RAIZ, "")}: URL fixa no workflow: ${linha.trim()}`);
        }
      }
    }
    expect(culpados).toEqual([]);
  });

  it("nenhum teste tem o ref de producao escrito no codigo", () => {
    const culpados: string[] = [];
    const pastaTestes = [
      ...arquivos(join(RAIZ, "e2e"), (n) => /\.(e2e\.)?tsx?$/.test(n)),
      ...arquivos(join(RAIZ, "src"), (n) => /\.(test|spec)\.tsx?$/.test(n)),
      ...arquivos(join(RAIZ, "supabase", "functions"), (n) => /\.test\.ts$/.test(n)),
    ];
    for (const caminho of pastaTestes) {
      const relativo = caminho.replace(RAIZ, "").replace(/\\/g, "/").replace(/^\//, "");
      if (REF_EM_TESTE_SEM_REDE.includes(relativo)) continue;
      // eslint-disable-next-line security/detect-non-literal-fs-filename -- caminhos vem de varredura do proprio repo, nao de entrada do usuario
      if (readFileSync(caminho, "utf8").includes(REF_PRODUCAO)) {
        culpados.push(caminho.replace(RAIZ, ""));
      }
    }
    expect(culpados).toEqual([]);
  });
});
