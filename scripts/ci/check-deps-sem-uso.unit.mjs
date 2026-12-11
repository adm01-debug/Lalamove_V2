import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";

import { depsSemUso, compararBaseline } from "./check-deps-sem-uso.mjs";

function repoCom(deps, arquivos) {
  const raiz = mkdtempSync(path.join(tmpdir(), "deps-"));
  writeFileSync(path.join(raiz, "package.json"), JSON.stringify({ dependencies: deps }));
  for (const [rel, conteudo] of Object.entries(arquivos)) {
    const completo = path.join(raiz, rel);
    mkdirSync(path.dirname(completo), { recursive: true });
    writeFileSync(completo, conteudo);
  }
  return raiz;
}

test("pacote importado no src nao aparece como sem uso", (t) => {
  const raiz = repoCom({ zod: "^4" }, {
    "src/a.ts": 'import { z } from "zod";\n',
  });
  t.after(() => rmSync(raiz, { recursive: true, force: true }));
  assert.deepEqual(depsSemUso(raiz), []);
});

test("pacote que ninguem cita e devolvido, em ordem", (t) => {
  const raiz = repoCom({ zod: "^4", "react-window": "^2" }, {
    "src/a.ts": 'import { z } from "zod";\n',
  });
  t.after(() => rmSync(raiz, { recursive: true, force: true }));
  assert.deepEqual(depsSemUso(raiz), ["react-window"]);
});

test("citacao em arquivo de config (vite.config.ts) conta como uso", (t) => {
  const raiz = repoCom({ "vite-plugin-pwa": "^1" }, {
    "src/main.ts": "console.log(1);\n",
    "vite.config.ts": 'plugins: ["vite-plugin-pwa"]\n',
  });
  t.after(() => rmSync(raiz, { recursive: true, force: true }));
  assert.deepEqual(depsSemUso(raiz), []);
});

test("sem package.json devolve null em vez de lista vazia", () => {
  const raiz = mkdtempSync(path.join(tmpdir(), "deps-vazio-"));
  try {
    assert.equal(depsSemUso(raiz), null);
  } finally {
    rmSync(raiz, { recursive: true, force: true });
  }
});

test("baseline separa divida nova de baseline vencido", () => {
  const atuais = ["@dnd-kit/core", "react-window"];
  const baseline = ["react-window", "@radix-ui/react-toast"];
  assert.deepEqual(compararBaseline(atuais, baseline), {
    novos: ["@dnd-kit/core"],
    vencidos: ["@radix-ui/react-toast"],
  });
});

test("baseline igual ao real nao acusa nada", () => {
  assert.deepEqual(compararBaseline(["react-window"], ["react-window"]), { novos: [], vencidos: [] });
});