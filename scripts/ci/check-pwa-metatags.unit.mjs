import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";

import {
  refsLocaisNoHtml,
  refsDoManifest,
  refsFaltando,
  problemasDoManifest,
  imagemSocialRelativa,
} from "./check-pwa-metatags.mjs";

test("refsLocaisNoHtml pega assets locais e ignora URL externa", () => {
  const html = `
    <link rel="icon" href="/favicon-32x32.png" />
    <link rel="canonical" href="https://exemplo.com/pagina" />
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter" />
    <meta property="og:image" content="/og-image.png" />
    <script src="/src/main.tsx"></script>`;
  assert.deepEqual(refsLocaisNoHtml(html), ["favicon-32x32.png", "og-image.png"]);
});

test("refsLocaisNoHtml pega content= de og:image (tambem e arquivo real)", () => {
  assert.deepEqual(refsLocaisNoHtml('<meta property="og:image" content="/a.png" />'), ["a.png"]);
});

test("refsDoManifest inclui icons, screenshots e icons dos shortcuts", () => {
  const refs = refsDoManifest({
    icons: [{ src: "/icons/icon-192.png" }],
    screenshots: [{ src: "/og-image.png" }],
    shortcuts: [{ icons: [{ src: "/icons/icon-512.png" }] }],
  });
  assert.deepEqual(refs, ["icons/icon-192.png", "icons/icon-512.png", "og-image.png"]);
});

test("refsFaltando acusa o asset que nao existe", (t) => {
  const dir = mkdtempSync(path.join(tmpdir(), "pub-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  mkdirSync(path.join(dir, "icons"));
  writeFileSync(path.join(dir, "icons", "icon-192.png"), "x");
  assert.deepEqual(refsFaltando(["icons/icon-192.png", "og-image.png"], dir), ["og-image.png"]);
});

const manifestoBom = {
  name: "App",
  short_name: "App",
  description: "d",
  start_url: "/dashboard",
  display: "standalone",
  theme_color: "#1a1a2e",
  icons: [
    { src: "/a.png", sizes: "192x192", purpose: "any" },
    { src: "/b.png", sizes: "512x512", purpose: "any" },
    { src: "/c.png", sizes: "512x512", purpose: "maskable" },
  ],
  shortcuts: [{ name: "X", url: "/x" }],
};

test("manifesto completo nao acusa nada", () => {
  assert.deepEqual(problemasDoManifest(manifestoBom), []);
});

test("manifesto so com favicon.ico (o bug real) acusa 192, 512 e maskable", () => {
  const erros = problemasDoManifest({
    ...manifestoBom,
    icons: [{ src: "/favicon.ico", sizes: "64x64 32x32 24x24 16x16" }],
  });
  assert.equal(erros.length, 3);
  assert.ok(erros.every((e) => /192x192|512x512|maskable/.test(e)));
});

test("display diferente de standalone acusa", () => {
  const erros = problemasDoManifest({ ...manifestoBom, display: "browser" });
  assert.deepEqual(erros, ["manifest display=browser, esperado standalone"]);
});

test("imagemSocialRelativa acusa og:image relativa e ausente", () => {
  const erros = imagemSocialRelativa('<meta property="og:image" content="/og-image.png">');
  assert.equal(erros.length, 2);
  assert.match(erros[0], /og:image nao e absoluta/);
  assert.match(erros[1], /twitter:image ausente/);
});

test("imagemSocialRelativa aceita as duas absolutas", () => {
  const html = `
    <meta property="og:image" content="https://x.com/og.png">
    <meta name="twitter:image" content="https://x.com/og.png">`;
  assert.deepEqual(imagemSocialRelativa(html), []);
});