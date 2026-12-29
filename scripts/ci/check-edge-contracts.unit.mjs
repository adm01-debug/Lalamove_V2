import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";

import {
  acharProblemas,
  leCorpoComoJson,
  nomesNoRegistro,
} from "./check-edge-contracts.mjs";

// Monta um `supabase/functions` de mentira para exercitar a guarda sem tocar no repo.
function repoFalso(edges, schemas) {
  const raiz = mkdtempSync(path.join(tmpdir(), "edge-contracts-"));
  for (const [nome, fonte] of Object.entries(edges)) {
    mkdirSync(path.join(raiz, nome), { recursive: true });
    writeFileSync(path.join(raiz, nome, "index.ts"), fonte);
  }
  mkdirSync(path.join(raiz, "_shared"), { recursive: true });
  writeFileSync(path.join(raiz, "_shared", "schemas.ts"), schemas);
  return raiz;
}

const CAMADA = 'import { jsonResponse } from "../_shared/contract.ts";\n';
const SCHEMAS = [
  "export const CONTRACT_REGISTRY: Record<ContractName, VersionedSchema> = {",
  '  "com-contrato": { v1: comContratoV1, v2: comContratoV2 },',
  "};",
].join("\n");

test("edge nova com a camada e no registro nao gera problema", () => {
  const raiz = repoFalso({ "com-contrato": CAMADA }, SCHEMAS);
  const registro = nomesNoRegistro(SCHEMAS);
  const { problemas } = acharProblemas({ entrada: null, registro, raiz });
  assert.deepEqual(problemas, []);
});

test("edge nova que le JSON e nao esta no registro e acusada", () => {
  const raiz = repoFalso(
    { "com-contrato": CAMADA, "edge-nova": 'const b = await req.json();\n' },
    SCHEMAS,
  );
  const registro = nomesNoRegistro(SCHEMAS);
  const { problemas } = acharProblemas({ entrada: null, registro, raiz });
  assert.equal(problemas.length, 2);
  assert.deepEqual(
    problemas.map((p) => p.tipo).sort(),
    ["fora-do-registro", "sem-camada"],
  );
  assert.ok(problemas.every((p) => p.edge === "edge-nova"));
});

test("edge no registro mas sem importar a camada e acusada", () => {
  const raiz = repoFalso(
    { "com-contrato": 'const b = await req.json();\n' },
    SCHEMAS,
  );
  const { problemas } = acharProblemas({
    entrada: null,
    registro: nomesNoRegistro(SCHEMAS),
    raiz,
  });
  assert.equal(problemas.length, 1);
  assert.equal(problemas[0].tipo, "sem-camada");
});

test("contrato no registro sem a pasta da edge e orfao", () => {
  const raiz = repoFalso({}, SCHEMAS);
  const { problemas } = acharProblemas({
    entrada: null,
    registro: nomesNoRegistro(SCHEMAS),
    raiz,
  });
  assert.equal(problemas.length, 1);
  assert.equal(problemas[0].tipo, "registro-orfao");
});

test("registro ilegivel derruba a guarda em vez de passar vazio", () => {
  const raiz = repoFalso({ "com-contrato": CAMADA }, SCHEMAS);
  const { problemas } = acharProblemas({ entrada: null, registro: null, raiz });
  assert.equal(problemas.length, 1);
  assert.equal(problemas[0].tipo, "registro-ilegivel");
});

test("dispensa vale para corpo opaco (HMAC/relatorio) e nao gera problema", () => {
  // eventos-inbox autentica por HMAC sobre os BYTES CRUS e tem contrato proprio
  // (contratos/eventos/*), nao o desta camada. (Os exemplos anteriores,
  // `zapp-callback` e `telemetry-csp-report`, sairam da lista ao ganhar
  // contrato em CONTRACT_REGISTRY.)
  const raiz = repoFalso(
    {
      "com-contrato": CAMADA,
      "eventos-inbox": 'const raw = await req.text();\nresumir(raw);\n',
    },
    SCHEMAS,
  );
  const { problemas } = acharProblemas({
    entrada: null,
    registro: nomesNoRegistro(SCHEMAS),
    raiz,
  });
  assert.deepEqual(problemas, []);
});

test("dispensa de edge que passou a ler JSON e revogada", () => {
  const raiz = repoFalso(
    {
      "com-contrato": CAMADA,
      "eventos-inbox": 'const b = await req.json();\n',
    },
    SCHEMAS,
  );
  const { problemas } = acharProblemas({
    entrada: null,
    registro: nomesNoRegistro(SCHEMAS),
    raiz,
  });
  assert.equal(problemas.length, 1);
  assert.equal(problemas[0].tipo, "dispensa-invalida");
  assert.match(problemas[0].detalhe, /interpreta o corpo como JSON/);
});

test("JSON.parse(await req.text()) conta como leitura de JSON", () => {
  assert.equal(leCorpoComoJson("const b = JSON.parse(await req.text());"), true);
  assert.equal(leCorpoComoJson("const b = await req.json();"), true);
  assert.equal(leCorpoComoJson("const raw = await req.text();"), false);
});

test("nomesNoRegistro le so as chaves de topo do registry", () => {
  const registro = nomesNoRegistro(
    [
      "export const CONTRACT_REGISTRY: Record<ContractName, VersionedSchema> = {",
      '  "a-um": { v1: aV1, v2: aV2 },',
      "  \"b-dois\": {",
      "    v1: bV1,",
      "    v2: bV2,",
      "  },",
      "};",
    ].join("\n"),
  );
  assert.deepEqual([...registro].sort(), ["a-um", "b-dois"]);
});
