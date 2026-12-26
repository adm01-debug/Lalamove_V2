import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";

import { exportsSemUso, compararBaseline } from "./check-exports-sem-uso.mjs";

function repoCom(arquivos) {
  const raiz = mkdtempSync(path.join(tmpdir(), "exports-"));
  for (const [rel, conteudo] of Object.entries(arquivos)) {
    const completo = path.join(raiz, rel);
    mkdirSync(path.dirname(completo), { recursive: true });
    writeFileSync(completo, conteudo);
  }
  return raiz;
}

test("export consumido por outro arquivo nao e orfao", (t) => {
  const raiz = repoCom({
    "src/a.ts": "export function calcularTotal() { return 1; }\n",
    "src/b.ts": 'import { calcularTotal } from "./a";\nconsole.log(calcularTotal());\n',
  });
  t.after(() => rmSync(raiz, { recursive: true, force: true }));
  assert.deepEqual(exportsSemUso(raiz), []);
});

test("export que ninguem cita aparece como orfao", (t) => {
  const raiz = repoCom({
    "src/a.ts": "export const MARGEM_OCULTA = 3;\nexport function usado() { return 1; }\n",
    "src/b.ts": 'import { usado } from "./a";\nconsole.log(usado());\n',
  });
  t.after(() => rmSync(raiz, { recursive: true, force: true }));
  assert.deepEqual(exportsSemUso(raiz), [{ arquivo: "src/a.ts", nome: "MARGEM_OCULTA" }]);
});

test("export block com alias pega o nome exportado", (t) => {
  const raiz = repoCom({
    "src/a.ts": "const interno = 1;\nexport { interno as nomePublico };\n",
  });
  t.after(() => rmSync(raiz, { recursive: true, force: true }));
  assert.deepEqual(exportsSemUso(raiz), [{ arquivo: "src/a.ts", nome: "nomePublico" }]);
});

test("edge function em supabase/functions entra na varredura", (t) => {
  const raiz = repoCom({
    "supabase/functions/x/index.ts": "export async function semChamador() { return 1; }\n",
  });
  t.after(() => rmSync(raiz, { recursive: true, force: true }));
  assert.deepEqual(exportsSemUso(raiz), [
    { arquivo: "supabase/functions/x/index.ts", nome: "semChamador" },
  ]);
});

test("baseline cobre o orfao conhecido e nao acusa nada", () => {
  const orfaos = [{ arquivo: "src/a.ts", nome: "antigo" }];
  const { novos, vencidos } = compararBaseline(orfaos, [{ arquivo: "src/a.ts", nome: "antigo" }]);
  assert.deepEqual(novos, []);
  assert.deepEqual(vencidos, []);
});

test("orfao fora do baseline e reportado como novo", () => {
  const { novos } = compararBaseline([{ arquivo: "src/a.ts", nome: "novo" }], []);
  assert.equal(novos.length, 1);
  assert.equal(novos[0].nome, "novo");
});

test("baseline vencido falha para o ratchet encolher", () => {
  const { vencidos } = compararBaseline([], [{ arquivo: "src/a.ts", nome: "resolvido" }]);
  assert.equal(vencidos.length, 1);
  assert.equal(vencidos[0].nome, "resolvido");
});