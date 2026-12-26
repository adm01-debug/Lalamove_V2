#!/usr/bin/env node
// Ratchet de camadas: componente e pagina nao falam direto com o banco.
//
// Acesso a dado mora em `src/hooks` e `src/services`. A divida que ja existe em
// `src/components` e `src/pages` fica congelada no baseline: por arquivo, o
// numero de imports do client Supabase e de `.from('...')` nao pode crescer, e
// arquivo novo comeca em zero.
//
// Uso: node scripts/ci/check-camadas.mjs [--update-baseline]
//      node scripts/ci/check-camadas.mjs [--root <dir>] [--baseline <path>]

import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_BASELINE = path.join(__dirname, "camadas-baseline.json");
const DEFAULT_ROOT = path.join(__dirname, "..", "..");

const PASTAS = ["src/components", "src/pages"];
const CLIENTE = "src/integrations/supabase/client";

const IMPORT_COM_FROM = /\b(?:import|export)\b([^'";]*?)\bfrom\s*["']([^"']+)["']/gu;
// `import "x"` e `import("x")`.
const IMPORT_DIRETO = /\bimport\s*\(?\s*["'`]([^"'`]+)["'`]/gu;
// So argumento literal; `Array.from("abc")` e afins nao sao acesso a dado.
const FROM_LITERAL = /(?<!\b(?:\w*Array|Buffer))\.from\s*(?:<[^()]*>)?\(\s*["'`]/gu;

function semComentarios(conteudo) {
  return String(conteudo ?? "")
    .split("\n")
    .map((linha) => (/^\s*(?:\/\/|\/\*|\*|\{\/\*)/u.test(linha) ? "" : linha))
    .join("\n");
}

function alvoDoImport(arquivo, especificador) {
  let alvo = especificador;
  if (especificador.startsWith("@/")) alvo = `src/${especificador.slice(2)}`;
  else if (especificador.startsWith(".")) alvo = path.posix.join(path.posix.dirname(arquivo), especificador);
  return alvo.replace(/\.[jt]sx?$/u, "");
}

/** `arquivo` e o caminho relativo a raiz do repo, com `/`. */
export function analisar(arquivo, conteudo) {
  const codigo = semComentarios(conteudo);
  let imports = 0;
  for (const [, clausula, especificador] of codigo.matchAll(IMPORT_COM_FROM)) {
    if (/^\s*type\b/u.test(clausula)) continue;
    if (alvoDoImport(arquivo, especificador) === CLIENTE) imports += 1;
    else if (especificador === "@supabase/supabase-js" && /\bcreateClient\b/u.test(clausula)) imports += 1;
  }
  for (const [, especificador] of codigo.matchAll(IMPORT_DIRETO)) {
    if (alvoDoImport(arquivo, especificador) === CLIENTE) imports += 1;
  }
  return { import: imports, from: [...codigo.matchAll(FROM_LITERAL)].length };
}

function listarFontes(root, pasta) {
  const absoluta = path.join(root, pasta);
  if (!existsSync(absoluta)) return [];
  return readdirSync(absoluta, { withFileTypes: true }).flatMap((entrada) => {
    const relativo = `${pasta}/${entrada.name}`;
    if (entrada.isDirectory()) return entrada.name === "__tests__" ? [] : listarFontes(root, relativo);
    return /(?<!\.(?:test|spec))\.[jt]sx?$/u.test(entrada.name) ? [relativo] : [];
  });
}

export function contar(root) {
  const contagem = {};
  for (const arquivo of PASTAS.flatMap((pasta) => listarFontes(root, pasta)).sort()) {
    const achado = analisar(arquivo, readFileSync(path.join(root, arquivo), "utf8"));
    if (achado.import > 0 || achado.from > 0) contagem[arquivo] = achado;
  }
  return contagem;
}

export function compararComBaseline(atual, baseline) {
  const regressoes = [];
  const melhorias = [];
  for (const arquivo of new Set([...Object.keys(atual), ...Object.keys(baseline)])) {
    for (const tipo of ["import", "from"]) {
      const quantidade = atual[arquivo]?.[tipo] ?? 0;
      const permitido = baseline[arquivo]?.[tipo] ?? 0;
      if (quantidade > permitido) regressoes.push({ arquivo, tipo, permitido, atual: quantidade });
      if (quantidade < permitido) melhorias.push({ arquivo, tipo, permitido, atual: quantidade });
    }
  }
  return { regressoes, melhorias };
}

function total(contagem) {
  const soma = { import: 0, from: 0 };
  for (const item of Object.values(contagem)) {
    soma.import += item.import;
    soma.from += item.from;
  }
  return soma;
}

const ROTULO = { import: "import do client Supabase", from: ".from('...')" };

export function runRatchet({ root = DEFAULT_ROOT, baselinePath = DEFAULT_BASELINE, updateBaseline = false } = {}) {
  const atual = contar(root);
  const soma = total(atual);
  const resumo = `${soma.import} import(s) do client e ${soma.from} .from() em ${Object.keys(atual).length} arquivos`;

  if (updateBaseline) {
    writeFileSync(
      baselinePath,
      `${JSON.stringify({ baseline: atual, total: soma, schemaVersion: 1 }, null, 2)}\n`,
      "utf8",
    );
    console.log(`Baseline de camadas reescrito: ${resumo}.`);
    return 0;
  }

  if (!existsSync(baselinePath)) {
    console.error(`FALHA: baseline ausente em ${baselinePath}. Rode com --update-baseline.`);
    return 1;
  }

  const baseline = JSON.parse(readFileSync(baselinePath, "utf8")).baseline ?? {};
  const { regressoes, melhorias } = compararComBaseline(atual, baseline);

  if (regressoes.length > 0) {
    console.error("FALHA: acesso novo ao banco direto em componente/pagina:");
    for (const { arquivo, tipo, permitido, atual: quantidade } of regressoes) {
      console.error(`  ${arquivo}: ${ROTULO[tipo]} ${quantidade} (baseline ${permitido})`);
    }
    console.error("Mova a consulta para um hook (src/hooks) ou servico (src/services).");
    console.error("Atualize o baseline somente quando a divida nova tiver aprovacao explicita.");
    return 1;
  }

  console.log(`OK — ${resumo} (divida congelada).`);
  if (melhorias.length > 0) {
    console.log(`Melhorou em: ${[...new Set(melhorias.map((m) => m.arquivo))].join(", ")}.`);
    console.log("Rode com --update-baseline para travar a melhoria.");
  }
  return 0;
}

export function main(argv = process.argv.slice(2)) {
  const opcoes = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--update-baseline") {
      opcoes.updateBaseline = true;
    } else if (arg === "--root" || arg === "--baseline") {
      const value = argv[i + 1];
      if (!value) throw new Error(`Valor ausente para ${arg}.`);
      opcoes[arg === "--root" ? "root" : "baselinePath"] = value;
      i += 1;
    } else {
      throw new Error(`Argumento desconhecido: ${arg}`);
    }
  }
  return runRatchet(opcoes);
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  process.exitCode = main();
}
