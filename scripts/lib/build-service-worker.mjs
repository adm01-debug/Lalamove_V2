// Etapa 105: injeta a versao da build e a lista de hosts de preview no sw.js.
//
// O Vite copia public/ para dist/ sem processar, entao o sw.js publicado sairia
// identico byte a byte entre deploys. O navegador compara o script do service worker
// e, sem diferenca, nunca dispara updatefound: o prompt "nova versao disponivel"
// jamais aparecia e o usuario ficava preso no chunk antigo.
import fs from "node:fs";
import path from "node:path";

/** Placeholders que precisam existir no sw.js: se faltar um, o build falha em vez
 *  de publicar um worker que nunca atualiza. */
export const PLACEHOLDERS = [
  "__BUILD_ID__",
  "__PREVIEW_HOSTS_EXATOS__",
  "__PREVIEW_HOSTS_SUFIXOS__",
  "__PREVIEW_HOSTS_PREFIXOS__",
];

/**
 * Devolve o conteudo final do sw.js. Puro: recebe o texto e os valores.
 * @param {string} fonte
 * @param {{ buildId: string, hostsExatos?: string[], hostsSufixos?: string[], hostsPrefixos?: string[] }} valores
 */
export function renderServiceWorker(fonte, valores) {
  const { buildId, hostsExatos = [], hostsSufixos = [], hostsPrefixos = [] } = valores;
  if (!buildId) throw new Error("build-service-worker: buildId vazio");

  for (const placeholder of PLACEHOLDERS) {
    if (!fonte.includes(placeholder)) {
      throw new Error("build-service-worker: placeholder " + placeholder + " ausente no sw.js");
    }
  }

  return fonte
    .replaceAll("__BUILD_ID__", String(buildId).replace(/[^A-Za-z0-9._-]/g, "-"))
    .replaceAll("__PREVIEW_HOSTS_EXATOS__", JSON.stringify([...hostsExatos]))
    .replaceAll("__PREVIEW_HOSTS_SUFIXOS__", JSON.stringify([...hostsSufixos]))
    .replaceAll("__PREVIEW_HOSTS_PREFIXOS__", JSON.stringify([...hostsPrefixos]));
}

/** Le public/sw.js, renderiza e grava em dist/sw.js (sobrescreve a copia crua). */
export function writeServiceWorker({ raiz, distDir = "dist", publicDir = "public", valores }) {
  const origem = path.join(raiz, publicDir, "sw.js");
  const destino = path.join(raiz, distDir, "sw.js");
  const fonte = fs.readFileSync(origem, "utf8");
  fs.writeFileSync(destino, renderServiceWorker(fonte, valores), "utf8");
  return destino;
}

/**
 * Plugin do vite: serve o sw.js renderizado em dev/preview (senao os placeholders
 * crus iriam para o navegador) e regrava dist/sw.js ao fim do build.
 */
export function serviceWorkerPlugin({ buildId, hostsExatos = [], hostsSufixos = [], hostsPrefixos = [] }) {
  const valores = {
    buildId,
    hostsExatos: [...hostsExatos],
    hostsSufixos: [...hostsSufixos],
    hostsPrefixos: [...hostsPrefixos],
  };
  let raiz = process.cwd();
  let outDir = "dist";

  const servir = (req, res, next) => {
    const caminho = (req.url || "").split("?")[0];
    if (caminho !== "/sw.js") return next();
    const fonte = fs.readFileSync(path.join(raiz, "public", "sw.js"), "utf8");
    res.setHeader("Content-Type", "application/javascript; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache");
    res.end(renderServiceWorker(fonte, valores));
  };

  return {
    name: "lalamove-service-worker",
    apply: "serve",
    configResolved(config) {
      raiz = config.root;
      outDir = config.build.outDir;
    },
    configureServer(server) {
      server.middlewares.use(servir);
    },
    configurePreviewServer(server) {
      server.middlewares.use(servir);
    },
  };
}

/**
 * Variante de build: sem `apply: serve`, para rodar `closeBundle` e regravar o
 * dist/sw.js depois que o Vite copiou public/.
 */
export function serviceWorkerBuildPlugin(opcoes = {}) {
  let raiz = process.cwd();
  let outDir = "dist";
  return {
    name: "lalamove-service-worker-build",
    apply: "build",
    configResolved(config) {
      raiz = config.root;
      outDir = config.build.outDir;
    },
    closeBundle() {
      writeServiceWorker({ raiz, distDir: outDir, valores: opcoes });
    },
  };
}
