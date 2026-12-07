#!/usr/bin/env node
// Guarda (etapa 165): sourcemap nao pode ir para o ar.
//
// `sourcemap: 'hidden'` no vite.config gera o `.map` e so omite o
// `//# sourceMappingURL=` do bundle. No Vercel, `dist/` inteiro e publicado:
// o mapa continua acessivel por URL direta (`/assets/index-<hash>.js.map`), e
// ali estao os fontes TypeScript completos do sistema. O browser nao anuncia,
// mas quem quiser achar tenta.
//
// A guarda olha o `dist/` de verdade (o que vai subir), nao o config: config
// diz a intencao, o artefato diz o fato.
//
// Uso:
//   node scripts/ci/check-sourcemap-publico.mjs           # exit 1 se houver .map
//   node scripts/ci/check-sourcemap-publico.mjs --dist x   # outra pasta

import { readdirSync, statSync, existsSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

/** Caminhos relativos de todo `.map` publicado sob `raiz`. Funcao pura. */
export function mapsPublicados(raiz) {
  if (!existsSync(raiz)) return null;
  const achados = [];
  const pilha = [""];
  while (pilha.length) {
    const rel = pilha.pop();
    const dir = path.join(raiz, rel);
    for (const entrada of readdirSync(dir)) {
      const relFilho = rel ? path.join(rel, entrada) : entrada;
      const completo = path.join(raiz, relFilho);
      if (statSync(completo).isDirectory()) {
        pilha.push(relFilho);
        continue;
      }
      if (entrada.endsWith(".map")) achados.push(relFilho.split(path.sep).join("/"));
    }
  }
  return achados.sort();
}

function main(argv) {
  const i = argv.indexOf("--dist");
  const raiz = i >= 0 ? argv[i + 1] : "dist";
  const maps = mapsPublicados(raiz);

  if (maps === null) {
    console.error(`[sourcemap] ${raiz} nao existe — rode o build antes desta guarda.`);
    return 1;
  }
  if (maps.length === 0) {
    console.log(`[sourcemap] OK — nenhum .map publicado em ${raiz}.`);
    return 0;
  }

  console.error(`[sourcemap] ${maps.length} sourcemap(s) iriam para o ar em ${raiz}:`);
  for (const m of maps.slice(0, 10)) console.error(`  - ${m}`);
  if (maps.length > 10) console.error(`  ... e mais ${maps.length - 10}`);
  console.error(
    "Os .map expoem os fontes TypeScript completos em /assets/*.js.map. " +
      "Mantenha `sourcemap: false` no build de producao (ou remova-os do dist antes do deploy).",
  );
  return 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exit(main(process.argv.slice(2)));
}
