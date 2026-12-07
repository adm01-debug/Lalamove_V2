#!/usr/bin/env node
// Guarda (etapa 160): `.env.example` e o que o front lê nao podem divergir.
//
// Duas falhas silenciosas motivam isto:
//   - variavel usada em `src` e ausente do exemplo: quem clona o repo so
//     descobre o nome dela lendo o codigo (ou nao descobre, e a feature some);
//   - variavel no exemplo que ninguem le: vira peso morto e sugere que o
//     sistema depende de algo que ja nao existe.
//
// Aceita a variavel COMENTADA no exemplo (`# VITE_X=...`): e assim que este repo
// documenta opcional com efeito colateral (chave que vai para o bundle, secret
// de servidor). O que importa e o nome estar la.
//
// Uso:
//   node scripts/ci/check-env-example.mjs            # exit 1 se divergir
//   node scripts/ci/check-env-example.mjs --listar    # so mostra os dois lados

import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const FONTE = "src";
const EXEMPLO = ".env.example";

/** Nomes `VITE_*` lidos pelo front via `import.meta.env`. */
export function usadosNaFonte(dir = FONTE) {
  const nomes = new Set();
  const pilha = [dir];
  while (pilha.length) {
    const atual = pilha.pop();
    for (const entrada of readdirSync(atual)) {
      const caminho = path.join(atual, entrada);
      if (statSync(caminho).isDirectory()) {
        pilha.push(caminho);
        continue;
      }
      if (!/\.(ts|tsx|js|jsx)$/.test(entrada)) continue;
      const fonte = readFileSync(caminho, "utf8");
      for (const m of fonte.matchAll(/import\.meta\.env\.(VITE_[A-Z0-9_]+)/g)) nomes.add(m[1]);
    }
  }
  return nomes;
}

/**
 * Nomes `VITE_*` citados no exemplo, inclusive os comentados.
 * `#VITE_X=` e `# VITE_X=` contam: o arquivo documenta o nome, so nao atribui.
 */
export function declaradosNoExemplo(conteudo) {
  const nomes = new Set();
  for (const linha of conteudo.split("\n")) {
    const m = linha.match(/^\s*#?\s*(VITE_[A-Z0-9_]+)\s*=/);
    if (m) nomes.add(m[1]);
  }
  return nomes;
}

/** Diferenca nos dois sentidos. Funcao pura: e ela que os testes exercitam. */
export function comparar(usados, declarados) {
  return {
    faltandoNoExemplo: [...usados].filter((n) => !declarados.has(n)).sort(),
    sobrandoNoExemplo: [...declarados].filter((n) => !usados.has(n)).sort(),
  };
}

function main(argv) {
  const usados = usadosNaFonte();
  const declarados = declaradosNoExemplo(readFileSync(EXEMPLO, "utf8"));
  const { faltandoNoExemplo, sobrandoNoExemplo } = comparar(usados, declarados);

  if (argv.includes("--listar")) {
    console.log(`[env-example] usados em ${FONTE} (${usados.size}): ${[...usados].sort().join(", ")}`);
    console.log(`[env-example] em ${EXEMPLO} (${declarados.size}): ${[...declarados].sort().join(", ")}`);
    return 0;
  }

  if (faltandoNoExemplo.length === 0 && sobrandoNoExemplo.length === 0) {
    console.log(`[env-example] OK — ${usados.size} variaveis VITE_* casam com ${EXEMPLO}.`);
    return 0;
  }

  console.error("[env-example] divergencia entre src e .env.example:");
  for (const n of faltandoNoExemplo) console.error(`  - ${n}: lida em ${FONTE} e ausente de ${EXEMPLO}`);
  for (const n of sobrandoNoExemplo) console.error(`  - ${n}: em ${EXEMPLO} e nunca lida em ${FONTE}`);
  return 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exit(main(process.argv.slice(2)));
}
