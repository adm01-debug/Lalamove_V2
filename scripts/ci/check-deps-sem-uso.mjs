#!/usr/bin/env node
// Guarda (etapa 179): dependencia de runtime declarada e nunca importada.
//
// O repo carregava 11 pacotes sem nenhum import (sobra do template shadcn):
// @dnd-kit/*, @hookform/resolvers, 6 @radix-ui/react-*, react-window. Nao ha
// dano visivel — o bundler elimina o nao usado — mas a lista de dependencias
// deixa de dizer a verdade, a instalacao fica maior e cada pacote parado e
// superficie de supply chain.
//
// Regra: toda chave de `dependencies` tem de aparecer como texto em pelo menos
// um arquivo do codigo/config. O nome do pacote em import ES aparece literal
// (`import x from "@radix-ui/react-toast"`), entao a varredura por texto pega.
//
// Baseline: os 11 conhecidos ficam listados em `deps-sem-uso-baseline.json`
// enquanto a PR que os remove nao mergeia. O ratchet funciona nos dois sentidos:
//   - pacote sem uso e FORA do baseline -> falha (entrou divida nova)
//   - pacote do baseline que JA tem uso -> falha (baseline vencido, encolher)
//
// Uso:
//   node scripts/ci/check-deps-sem-uso.mjs
//   node scripts/ci/check-deps-sem-uso.mjs --root <dir> --baseline <arquivo>

import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_ROOT = path.join(__dirname, "..", "..");
const DEFAULT_BASELINE = path.join(__dirname, "deps-sem-uso-baseline.json");

const DIRS = [
  "src",
  "scripts",
  "supabase/functions",
  "e2e",
  "n8n",
  ".github/workflows",
];
const FILES = [
  "vite.config.ts",
  "vitest.config.ts",
  "playwright.config.ts",
  "eslint.config.js",
  "postcss.config.js",
  "tailwind.config.ts",
  "index.html",
];
const IGNORAR = new Set(["node_modules", ".git", "dist", "coverage", "playwright-report"]);

function arquivosDe(raiz) {
  const achados = [];
  const pilha = [];
  for (const d of DIRS) {
    const completo = path.join(raiz, d);
    if (existsSync(completo)) pilha.push(completo);
  }
  for (const f of FILES) {
    const completo = path.join(raiz, f);
    if (existsSync(completo)) achados.push(completo);
  }
  while (pilha.length) {
    const dir = pilha.pop();
    for (const entrada of readdirSync(dir)) {
      if (IGNORAR.has(entrada)) continue;
      // A propria guarda e o baseline citam os nomes dos pacotes vigiados; se
      // entrarem na varredura, todo pacote do baseline passa a "ter uso".
      if (entrada.includes("deps-sem-uso")) continue;
      const completo = path.join(dir, entrada);
      if (statSync(completo).isDirectory()) pilha.push(completo);
      else achados.push(completo);
    }
  }
  return achados;
}

/** Dependencias de runtime cujo nome nao aparece em nenhum arquivo do codigo. */
export function depsSemUso(raiz) {
  const pkgPath = path.join(raiz, "package.json");
  if (!existsSync(pkgPath)) return null;
  const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));
  const deps = Object.keys(pkg.dependencies ?? {});
  const arquivos = arquivosDe(raiz);
  const textos = arquivos.map((f) => readFileSync(f, "utf8"));
  return deps
    .filter((d) => !textos.some((t) => t.includes(d)))
    .sort();
}

export function compararBaseline(atuais, baseline) {
  const conhecidos = new Set(baseline ?? []);
  const novos = atuais.filter((d) => !conhecidos.has(d));
  const vencidos = [...conhecidos].filter((d) => !atuais.includes(d)).sort();
  return { novos, vencidos };
}

function main(argv) {
  const iRoot = argv.indexOf("--root");
  const iBase = argv.indexOf("--baseline");
  const raiz = iRoot >= 0 ? argv[iRoot + 1] : DEFAULT_ROOT;
  const basePath = iBase >= 0 ? argv[iBase + 1] : DEFAULT_BASELINE;
  const atuais = depsSemUso(raiz);
  if (atuais === null) {
    console.error("package.json nao encontrado em " + raiz);
    return 1;
  }
  const baseline = existsSync(basePath)
    ? JSON.parse(readFileSync(basePath, "utf8")).deps ?? []
    : [];
  const { novos, vencidos } = compararBaseline(atuais, baseline);
  let falhou = false;
  if (novos.length) {
    falhou = true;
    console.error("Dependencia de runtime sem nenhum uso — remova do package.json:");
    for (const d of novos) console.error("  " + d);
  }
  if (vencidos.length) {
    falhou = true;
    console.error("Baseline vencido — estes pacotes JA sao usados, tire do deps-sem-uso-baseline.json:");
    for (const d of vencidos) console.error("  " + d);
  }
  if (!falhou) console.log("OK — nenhuma dependencia de runtime sem uso fora do baseline");
  return falhou ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exit(main(process.argv.slice(2)));
}