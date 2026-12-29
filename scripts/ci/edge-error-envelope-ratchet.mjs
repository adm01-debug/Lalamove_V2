#!/usr/bin/env node
// Ratchet do envelope de erro das Edge Functions.
//
// O contrato unico de erro (_shared/contract.ts) manda toda falha sair como
//   { error: { code, message, fields }, meta: { contractVersion, timestamp } }
// produzido por `buildErrorBody` / `errorResponse`. A normalizacao de 25/12
// cobriu o caminho de validacao (422) e algumas respostas escolhidas a dedo,
// mas a maioria das edges ainda devolve o formato antigo e plano
// (`{ error: "texto" }`), que o front so consegue ler pelo fallback de
// `src/lib/edge-error.ts`.
//
// Converter tudo de uma vez muda a forma da resposta de 24 edges e e decisao
// do dono (quebra consumidor externo). Ate la, este ratchet congela a divida:
// por edge, o numero de respostas de erro fora do envelope nao pode crescer, e
// nenhuma edge nova pode entrar na lista.
//
// Uso: node scripts/ci/edge-error-envelope-ratchet.mjs [--update-baseline]
//      node scripts/ci/edge-error-envelope-ratchet.mjs [--root <dir>] [--baseline <path>]

import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_BASELINE = path.join(__dirname, "edge-error-envelope-baseline.json");
const DEFAULT_ROOT = path.join(__dirname, "..", "..");

// Helpers que montam o envelope. Se um deles aparece na vizinhanca da
// resposta, a falha ja sai no formato unico.
const HELPERS_DO_ENVELOPE = [
  "buildErrorBody",
  "errorResponse(",
  "contractSchemaResponse",
  "corpoGrande(",
];

// Quantas linhas acima/abaixo contam como "vizinhanca" da resposta.
const JANELA_ACIMA = 13;
const JANELA_ABAIXO = 2;

// Uma resposta de erro e: `status: 4xx|5xx` (new Response / objeto literal) ou
// um helper de JSON com o status como argumento posicional (`json(x, 401)`).
const RESPOSTA_DE_ERRO = /(?:status:\s*(?:4\d\d|5\d\d))|(?:\b(?:json|jsonResponse)\([^;]*,\s*(?:4\d\d|5\d\d))/u;

export function respostasForaDoEnvelope(conteudo) {
  const linhas = String(conteudo ?? "").replace(/\r\n?/gu, "\n").split("\n");
  const fora = [];
  for (let i = 0; i < linhas.length; i += 1) {
    if (!RESPOSTA_DE_ERRO.test(linhas[i])) continue;
    const janela = linhas
      .slice(Math.max(0, i - JANELA_ACIMA), i + 1 + JANELA_ABAIXO)
      .join("\n");
    if (HELPERS_DO_ENVELOPE.some((helper) => janela.includes(helper))) continue;
    fora.push({ linha: i + 1, trecho: linhas[i].trim().slice(0, 100) });
  }
  return fora;
}

export function contarPorEdge(root) {
  const base = path.join(root, "supabase", "functions");
  if (!existsSync(base)) return {};
  const contagem = {};
  for (const entrada of readdirSync(base, { withFileTypes: true })) {
    if (!entrada.isDirectory() || entrada.name.startsWith("_")) continue;
    const indexPath = path.join(base, entrada.name, "index.ts");
    if (!existsSync(indexPath)) continue;
    const fora = respostasForaDoEnvelope(readFileSync(indexPath, "utf8"));
    if (fora.length > 0) contagem[entrada.name] = fora.length;
  }
  return contagem;
}

export function compararComBaseline(atual, baseline) {
  const regressoes = [];
  for (const [edge, quantidade] of Object.entries(atual)) {
    const permitido = baseline[edge] ?? 0;
    if (quantidade > permitido) {
      regressoes.push({ edge, permitido, atual: quantidade });
    }
  }
  const melhorias = [];
  for (const [edge, permitido] of Object.entries(baseline)) {
    const quantidade = atual[edge] ?? 0;
    if (quantidade < permitido) melhorias.push({ edge, permitido, atual: quantidade });
  }
  return { regressoes, melhorias };
}

function total(contagem) {
  return Object.values(contagem).reduce((soma, n) => soma + n, 0);
}

export function runRatchet({ root = DEFAULT_ROOT, baselinePath = DEFAULT_BASELINE, updateBaseline = false } = {}) {
  const atual = contarPorEdge(root);

  if (updateBaseline) {
    writeFileSync(
      baselinePath,
      `${JSON.stringify({ baseline: atual, total: total(atual), schemaVersion: 1 }, null, 2)}\n`,
      "utf8",
    );
    console.log(`Baseline do envelope de erro reescrito: ${total(atual)} respostas em ${Object.keys(atual).length} edges.`);
    return 0;
  }

  if (!existsSync(baselinePath)) {
    console.error(`FALHA: baseline ausente em ${baselinePath}. Rode com --update-baseline.`);
    return 1;
  }

  const baseline = JSON.parse(readFileSync(baselinePath, "utf8")).baseline ?? {};
  const { regressoes, melhorias } = compararComBaseline(atual, baseline);

  if (regressoes.length > 0) {
    console.error("FALHA: novas respostas de erro fora do envelope unico:");
    for (const { edge, permitido, atual: quantidade } of regressoes) {
      console.error(`  ${edge}: ${quantidade} (baseline ${permitido})`);
    }
    console.error("Use buildErrorBody/errorResponse de supabase/functions/_shared/contract.ts.");
    console.error("Atualize o baseline somente quando a divida nova tiver aprovacao explicita.");
    return 1;
  }

  const resumo = `OK — ${total(atual)} respostas de erro fora do envelope em ${Object.keys(atual).length} edges (baseline ${total(baseline)}).`;
  if (melhorias.length > 0) {
    console.log(`${resumo} Melhorou em: ${melhorias.map((m) => `${m.edge} ${m.permitido}->${m.atual}`).join(", ")}.`);
    console.log("Rode com --update-baseline para travar a melhoria.");
  } else {
    console.log(resumo);
  }
  return 0;
}

export function main() {
  const argv = process.argv.slice(2);
  let root = DEFAULT_ROOT;
  let baselinePath = DEFAULT_BASELINE;
  let updateBaseline = false;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--update-baseline") {
      updateBaseline = true;
    } else if (arg === "--root" || arg === "--baseline") {
      const value = argv[i + 1];
      if (!value) throw new Error(`Valor ausente para ${arg}.`);
      if (arg === "--root") root = value;
      else baselinePath = value;
      i += 1;
    } else if (arg === "--help") {
      console.log(`Uso:
  node scripts/ci/edge-error-envelope-ratchet.mjs
  node scripts/ci/edge-error-envelope-ratchet.mjs --update-baseline
  node scripts/ci/edge-error-envelope-ratchet.mjs --root <dir> --baseline <path>`);
      return 0;
    } else {
      throw new Error(`Argumento desconhecido: ${arg}`);
    }
  }

  return runRatchet({ root, baselinePath, updateBaseline });
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  process.exitCode = main();
}
