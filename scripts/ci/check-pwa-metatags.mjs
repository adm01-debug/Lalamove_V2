#!/usr/bin/env node
// Guarda (etapas 156-158): PWA instalavel e metatags de compartilhamento
// apontando para o arquivo que existe de verdade.
//
// O bug que motivou a guarda: `index.html` referenciava favicon-32x32.png,
// og-image.png, browserconfig.xml e mais 3 assets que nunca existiram em
// `public/`. No Vercel o SPA fallback responde 200 com o proprio HTML, entao
// `curl -I` dizia "200 OK" e ninguem via o problema -- mas o navegador baixava
// 1 KB de HTML achando que era um PNG. O manifest apontava somente para
// `favicon.ico`, entao o Chrome nunca ofereceu "Instalar app".
//
// A guarda olha os artefatos, nao a intencao: todo `src`/`href` local citado
// no index.html ou no manifest tem que existir em `public/`.

import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

/** Caminhos locais (sem barra inicial) citados num HTML. Funcao pura. */
export function refsLocaisNoHtml(html) {
  const refs = new Set();
  // src/href cobrem <link>/<script>; content= cobre og:image/twitter:image, que
  // tambem sao arquivos que precisam existir.
  const re =
    /\b(?:src|href|content)\s*=\s*["'](\/[^"'?]*\.(?:png|ico|svg|xml|json|webmanifest|jpg|jpeg|webp))["']/gi;
  for (const m of html.matchAll(re)) refs.add(m[1].replace(/^\//, ""));
  return [...refs].sort();
}

/** `src` de todos os icones e screenshots de um manifest. Funcao pura. */
export function refsDoManifest(manifest) {
  const refs = new Set();
  const coletar = (lista) => {
    for (const item of lista ?? []) if (item && typeof item.src === "string") refs.add(item.src.replace(/^\//, ""));
  };
  coletar(manifest.icons);
  coletar(manifest.screenshots);
  for (const atalho of manifest.shortcuts ?? []) coletar(atalho.icons);
  return [...refs].sort();
}

/** Refs citadas que nao existem em `publicDir`. Funcao pura. */
export function refsFaltando(refs, publicDir) {
  return refs.filter((rel) => !existsSync(path.join(publicDir, rel)));
}

/** Erros de instalabilidade do manifest. Funcao pura. */
export function problemasDoManifest(manifest) {
  const erros = [];
  const icones = manifest.icons ?? [];
  const tem = (tam, purpose) =>
    icones.some((i) => (i.sizes ?? "").split(" ").includes(tam) && (i.purpose ?? "any").includes(purpose));
  if (!tem("192x192", "any")) erros.push("manifest sem icone 192x192 (exigencia de instalabilidade)");
  if (!tem("512x512", "any")) erros.push("manifest sem icone 512x512 (exigencia de instalabilidade)");
  if (!tem("512x512", "maskable")) erros.push("manifest sem icone maskable 512x512 (Android corta o icone)");
  if (!manifest.start_url) erros.push("manifest sem start_url");
  if (manifest.display !== "standalone") erros.push(`manifest display=${manifest.display}, esperado standalone`);
  if (!manifest.theme_color) erros.push("manifest sem theme_color");
  if (!/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(manifest.theme_color ?? "")) erros.push("theme_color nao e hex valido");
  for (const chave of ["name", "short_name", "description"]) {
    if (!manifest[chave]) erros.push(`manifest sem ${chave}`);
  }
  if ((manifest.shortcuts ?? []).length === 0) erros.push("manifest sem shortcuts");
  return erros;
}

/** `og:image`/`twitter:image` precisam ser URL absoluta. Funcao pura. */
export function imagemSocialRelativa(html) {
  const rel = [];
  for (const prop of ["og:image", "twitter:image"]) {
    const re = new RegExp(`(?:property|name)=["']${prop}["']\\s+content=["']([^"']+)["']`, "i");
    const m = html.match(re);
    if (!m) rel.push(`${prop} ausente`);
    else if (!/^https?:\/\//i.test(m[1])) rel.push(`${prop} nao e absoluta (${m[1]})`);
  }
  return rel;
}

function main(argv) {
  const raiz = argv[2] ?? process.cwd();
  const publicDir = path.join(raiz, "public");
  const html = readFileSync(path.join(raiz, "index.html"), "utf8");
  const manifest = JSON.parse(readFileSync(path.join(publicDir, "manifest.json"), "utf8"));

  const erros = [
    ...refsFaltando(refsLocaisNoHtml(html), publicDir).map((r) => `index.html cita /${r}, que nao existe em public/`),
    ...refsFaltando(refsDoManifest(manifest), publicDir).map((r) => `manifest cita /${r}, que nao existe em public/`),
    ...problemasDoManifest(manifest),
    ...imagemSocialRelativa(html),
  ];

  if (erros.length) {
    console.error(`FALHOU — ${erros.length} problema(s) de PWA/SEO:`);
    for (const e of erros) console.error(`  - ${e}`);
    process.exit(1);
  }
  console.log("OK — assets do PWA existem, manifest instalavel e metatags sociais absolutas");
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) main(process.argv);