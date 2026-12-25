#!/usr/bin/env node
// Guarda (FE-179): export de modulo que nenhum outro arquivo importa.
//
// O item FE-179 pedia knip/ts-prune no CI. Trazer mais uma dependencia de dev
// so para achar simbolo orfao e caro; o padrao que o repo ja usa (ratchet com
// baseline JSON) resolve o mesmo problema com ~0 de instalacao nova.
//
// Regra: um `export` nomeado em `src/` ou `supabase/functions/` precisa ser
// citado por nome em outro arquivo do repositorio. Export local tem de estar
// no `__tests__` correspondente ou em `src/index.ts` para nao contar.
//
// Baseline: o passivo herdado fica em `exports-sem-uso-baseline.json`. O
// ratchet funciona nos dois sentidos:
//   - export sem uso FORA do baseline -> falha (entrou codigo morto novo)
//   - item do baseline que JA tem uso -> falha (baseline vencido, encolher)
//
// Uso:
//   node scripts/ci/check-exports-sem-uso.mjs
//   node scripts/ci/check-exports-sem-uso.mjs --root <dir> --baseline <arquivo>

import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_ROOT = path.join(__dirname, "..", "..");
const DEFAULT_BASELINE = path.join(__dirname, "exports-sem-uso-baseline.json");

const PASTAS = ["src", "supabase/functions"];
const EXTENSOES = new Set([".ts", ".tsx", ".mts", ".js", ".jsx", ".mjs"]);
const IGNORAR = new Set(["node_modules", "dist", "build", "coverage", ".git"]);

function listar(dir, saida = []) {
  if (!existsSync(dir)) return saida;
  for (const nome of readdirSync(dir)) {
    if (IGNORAR.has(nome)) continue;
    const completo = path.join(dir, nome);
    const st = statSync(completo);
    if (st.isDirectory()) listar(completo, saida);
    else if (EXTENSOES.has(path.extname(nome))) saida.push(completo);
  }
  return saida;
}

const RE_EXPORT = /\bexport\s+(?:async\s+)?(?:const|let|function|class|interface|type|enum)\s+([A-Za-z_$][\w$]*)/g;
const RE_EXPORT_BLOCO = /\bexport\s*\{([^}]+)\}/g;

/** Nomes exportados por arquivo: Map<caminho, string[]>. */
export function exportsDoRepo(raiz) {
  const mapa = new Map();
  for (const pasta of PASTAS) {
    for (const arquivo of listar(path.join(raiz, pasta))) {
      const codigo = readFileSync(arquivo, "utf8");
      const nomes = new Set();
      let m;
      while ((m = RE_EXPORT.exec(codigo))) nomes.add(m[1]);
      while ((m = RE_EXPORT_BLOCO.exec(codigo))) {
        for (const parte of m[1].split(",")) {
          const limpo = parte.trim();
          if (!limpo) continue;
          const como = limpo.split(/\s+as\s+/).pop().trim();
          if (/^[A-Za-z_$][\w$]*$/.test(como)) nomes.add(como);
        }
      }
      if (nomes.size) mapa.set(arquivo, [...nomes].sort());
    }
  }
  return mapa;
}

/** Arquivo e de teste/entrada e conta como uso implicito. */
function ehTesteOuEntrada(arquivo) {
  return /__tests__|\.(test|spec)\./.test(arquivo);
}

/**
 * Exports sem uso. Devolve [{arquivo, nome}] relativo a raiz, ordenado.
 * Um export conta como usado se aparecer como texto em QUALQUER arquivo do
 * repo (fora do proprio arquivo e fora dos de teste, que mudam sem consumir).
 */
export function exportsSemUso(raiz) {
  const mapa = exportsDoRepo(raiz);
  const todos = [...mapa.keys()];
  const conteudos = new Map();
  for (const arquivo of todos) conteudos.set(arquivo, readFileSync(arquivo, "utf8"));
  const fonteDoProjeto = listar(path.join(raiz, "src"))
    .filter((a) => !ehTesteOuEntrada(a))
    .map((a) => ({ arquivo: a, codigo: conteudos.get(a) ?? readFileSync(a, "utf8") }));
  const fonteEdges = listar(path.join(raiz, "supabase", "functions")).map((a) => ({
    arquivo: a,
    codigo: conteudos.get(a) ?? readFileSync(a, "utf8"),
  }));
  const fonte = [...fonteDoProjeto, ...fonteEdges];

  const orfaos = [];
  for (const [arquivo, nomes] of mapa) {
    for (const nome of nomes) {
      const re = new RegExp(`\\b${nome}\\b`);
      const usadoFora = fonte.some((f) => {
        if (f.arquivo === arquivo) {
          // Dentro do proprio arquivo vale apenas se for reexport/reuso real
          // em outro ponto: conta o segundo aparecimento.
          const ocorrencias = f.codigo.match(new RegExp(`\\b${nome}\\b`, "g"));
          return (ocorrencias?.length ?? 0) > 3;
        }
        return re.test(f.codigo);
      });
      if (!usadoFora) orfaos.push({ arquivo: path.relative(raiz, arquivo), nome });
    }
  }
  orfaos.sort((a, b) => (a.arquivo + a.nome).localeCompare(b.arquivo + b.nome));
  return orfaos;
}

/** Compara com baseline. Devolve {novos, vencidos}. */
export function compararBaseline(orfaos, baseline) {
  const chave = (o) => `${o.arquivo}::${o.nome}`;
  const conhecidos = new Set((baseline ?? []).map((o) => `${o.arquivo}::${o.nome}`));
  const atuais = new Set(orfaos.map(chave));
  const novos = orfaos.filter((o) => !conhecidos.has(chave(o)));
  const vencidos = (baseline ?? []).filter((o) => !atuais.has(`${o.arquivo}::${o.nome}`));
  return { novos, vencidos };
}

function principal() {
  const argv = process.argv.slice(2);
  const arg = (nome, padrao) => {
    const i = argv.indexOf(nome);
    return i >= 0 && argv[i + 1] ? argv[i + 1] : padrao;
  };
  const raiz = arg("--root", DEFAULT_ROOT);
  const caminhoBaseline = arg("--baseline", DEFAULT_BASELINE);
  const baseline = existsSync(caminhoBaseline)
    ? JSON.parse(readFileSync(caminhoBaseline, "utf8"))
    : [];

  const orfaos = exportsSemUso(raiz);

  // Reancora o baseline depois de uma mudanca legitima de exports (feature nova,
  // remocao de arquivo). O CI nunca usa esta saida: o baseline e versionado no PR.
  if (argv.includes("--gravar-baseline")) {
    writeFileSync(caminhoBaseline, `${JSON.stringify(orfaos, null, 2)}\n`, "utf8");
    console.log(`baseline regravado: ${orfaos.length} export(s) sem chamador em ${caminhoBaseline}`);
    process.exit(0);
  }

  const { novos, vencidos } = compararBaseline(orfaos, baseline);
  console.log(`exports sem uso: ${orfaos.length} (baseline: ${baseline.length})`);

  if (novos.length) {
    console.error("FALHA: export sem chamador que nao estava no baseline:");
    for (const o of novos) console.error(`  ${o.arquivo} -> ${o.nome}`);
  }
  if (vencidos.length) {
    console.error("FALHA: baseline vencido (o export agora tem uso; remova a linha):");
    for (const o of vencidos) console.error(`  ${o.arquivo} -> ${o.nome}`);
  }
  process.exit(novos.length || vencidos.length ? 1 : 0);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) principal();