import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";

import { mapsPublicados } from "./check-sourcemap-publico.mjs";

function distCom(arquivos) {
  const raiz = mkdtempSync(path.join(tmpdir(), "dist-"));
  for (const rel of arquivos) {
    const completo = path.join(raiz, rel);
    mkdirSync(path.dirname(completo), { recursive: true });
    writeFileSync(completo, "x");
  }
  return raiz;
}

test("dist sem .map passa limpo", (t) => {
  const raiz = distCom(["assets/index-abc.js", "index.html"]);
  t.after(() => rmSync(raiz, { recursive: true, force: true }));
  assert.deepEqual(mapsPublicados(raiz), []);
});

test("acha .map em subpasta e devolve caminho relativo com barra", (t) => {
  const raiz = distCom(["assets/a.js.map", "assets/b.js"]);
  t.after(() => rmSync(raiz, { recursive: true, force: true }));
  assert.deepEqual(mapsPublicados(raiz), ["assets/a.js.map"]);
});

test("lista completa, ordenada", (t) => {
  const raiz = distCom(["b.js.map", "assets/z.js.map", "assets/a.js.map"]);
  t.after(() => rmSync(raiz, { recursive: true, force: true }));
  assert.deepEqual(mapsPublicados(raiz), ["assets/a.js.map", "assets/z.js.map", "b.js.map"]);
});

test("dist ausente e null (build nao rodou), nao lista vazia", () => {
  assert.equal(mapsPublicados(path.join(tmpdir(), "nao-existe-" + Date.now())), null);
});
