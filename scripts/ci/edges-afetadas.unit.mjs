// node --test scripts/ci/edges-afetadas.unit.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';

import { blocosDeConfig, edgesAfetadas, grafoDe, importsRelativos } from './edges-afetadas.mjs';
import { pastasDeFuncao } from './check-functions-config.mjs';

const F = 'supabase/functions';
const ARQUIVOS = {
  [`${F}/_shared/cors.ts`]: 'export const c = 1;',
  [`${F}/_shared/fila.ts`]: "export * from './cors.ts';",
  [`${F}/a/index.ts`]: "import { c } from '../_shared/cors.ts';",
  [`${F}/b/index.ts`]: 'import {\n  x,\n} from "../c/util.ts";\nimport "npm:zod";',
  [`${F}/c/index.ts`]: "const m = await import('./util.ts');",
  [`${F}/c/util.ts`]: "import type { c } from '../_shared/fila.ts';",
  [`${F}/d/index.ts`]: "import 'https://esm.sh/x';",
};
const FUNCOES = ['a', 'b', 'c', 'd'];
const afetadas = (alterados, extra = {}) =>
  edgesAfetadas({ alterados, funcoes: FUNCOES, ler: (p) => ARQUIVOS[p] ?? null, ...extra });

test('le import estatico, multilinha, dinamico e de efeito colateral; ignora remoto', () => {
  const codigo = "import a from './a.ts';\nexport * from \"../b.ts\";\nawait import('./c.ts');\nimport './d.ts';\nimport z from 'npm:zod';";
  assert.deepEqual(importsRelativos(codigo), ['./a.ts', '../b.ts', './c.ts', './d.ts']);
});

test('mudanca so em _shared alcanca quem importa, direta ou indiretamente', () => {
  assert.deepEqual(afetadas([`${F}/_shared/cors.ts`]), ['a', 'b', 'c']);
  assert.deepEqual(afetadas([`${F}/_shared/fila.ts`]), ['b', 'c']);
});

test('import entre edges alcanca a edge que importa', () => {
  assert.deepEqual(afetadas([`${F}/c/util.ts`]), ['b', 'c']);
});

test('arquivo apagado ainda importado aparece no grafo', () => {
  const ler = (p) => (p.endsWith('index.ts') ? "import './sumiu.ts';" : null);
  assert.ok(grafoDe(`${F}/a/index.ts`, ler).has(`${F}/a/sumiu.ts`));
});

test('teste e arquivo fora do grafo nao afetam ninguem', () => {
  assert.deepEqual(afetadas([`${F}/a/x.test.ts`, `${F}/_shared/nao-usado.ts`, 'src/App.tsx']), []);
});

test('arquivo da propria pasta conta mesmo sem import', () => {
  assert.deepEqual(afetadas([`${F}/d/template.html`]), ['d']);
});

test('deno.json na raiz de functions vale para todas; md nao', () => {
  assert.deepEqual(afetadas([`${F}/deno.json`]), FUNCOES);
  assert.deepEqual(afetadas([`${F}/README.md`]), []);
});

test('config.toml: so a edge cujo bloco mudou', () => {
  const antes = 'project_id = "x"\n# c\n[functions.a]\nverify_jwt = true\n[functions.d]\nverify_jwt = true\n';
  const depois = 'project_id = "x"\n\n[functions.a]\n# comentario novo\nverify_jwt = true\n\n[functions.d]\nverify_jwt = false\n';
  assert.deepEqual(afetadas(['supabase/config.toml'], { configAntes: antes, configDepois: depois }), ['d']);
  assert.deepEqual([...blocosDeConfig(depois).keys()], ['a', 'd']);
});

test('reimplantacao sem mudanca confere todas', () => {
  assert.deepEqual(afetadas([]), FUNCOES);
});

test('--todas (dispatch manual): confere todas mesmo com diff que nao toca edge', () => {
  assert.deepEqual(afetadas(['src/App.tsx']), []);
  assert.deepEqual(afetadas(['src/App.tsx'], { todas: true }), FUNCOES);
});

// Contra o repositorio real: se o leitor de import quebrar, a volta atras fica cega.
test('repositorio: imports entre edges conhecidos sao seguidos', () => {
  const ler = (p) => (existsSync(p) && statSync(p).isFile() ? readFileSync(p, 'utf8') : null);
  const real = (alterado) => edgesAfetadas({ alterados: [alterado], funcoes: pastasDeFuncao(), ler });
  const importamLoginGuard = real(`${F}/login-guard/request.ts`);
  for (const edge of ['login-guard', 'mfa-session-log', 'web-vitals']) assert.ok(importamLoginGuard.includes(edge), edge);
  assert.ok(real(`${F}/lalamove-webhook/notificationQueue.ts`).includes('lalamove-api'));
  assert.ok(real(`${F}/geo-gateway/providers/mapbox.ts`).includes('check-external-api'));
  assert.ok(real(`${F}/_shared/cors.ts`).length > 20);
});
