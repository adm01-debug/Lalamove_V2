/**
 * Etapa 106: nenhuma consulta pode pedir `select('*')`.
 *
 * O PostgREST devolve TODAS as colunas de TODAS as linhas pedidas. Em tabelas
 * que crescem (contacts, tracking_events, notification_messages, job_queue)
 * isso multiplica o payload sem que a tela use a maior parte dos campos, e
 * qualquer coluna nova passa a trafegar por acidente. Colunas explicitas
 * deixam o payload previsivel e o `tsc` acusa o consumidor que pedir um campo
 * fora da lista.
 *
 * Escopo: `src/`. As edge functions (`supabase/functions/`) tem o proprio
 * pipeline de contrato (Deno Contract Tests) e ficaram para etapa separada.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const ALVOS = ["src/hooks", "src/services"];
const EXTS = new Set([".ts", ".tsx"]);

/** @returns {string[]} arquivos .ts/.tsx sob os diretorios alvo */
function arquivos(dir, acc = []) {
  if (!fs.existsSync(dir)) return acc;
  for (const entrada of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entrada.name);
    if (entrada.isDirectory()) {
      arquivos(p, acc);
    } else if (EXTS.has(path.extname(entrada.name)) && !entrada.name.includes(".test.")) {
      acc.push(p);
    }
  }
  return acc;
}

const STAR = /\.select\(\s*['"]\*(['"])\s*\)/;

function violacoes(raiz = RAIZ) {
  const achados = [];
  for (const alvo of ALVOS) {
    for (const arquivo of arquivos(path.join(raiz, alvo))) {
      const texto = fs.readFileSync(arquivo, "utf8");
      texto.split("\n").forEach((linha, i) => {
        if (STAR.test(linha)) {
          achados.push(path.relative(raiz, arquivo).replace(/\\/g, "/") + ":" + (i + 1) + " " + linha.trim());
        }
      });
    }
  }
  return achados;
}

test("nenhum select('*') em src/hooks e src/services", () => {
  const achados = violacoes();
  assert.deepEqual(achados, [], "troque por colunas explicitas:\\n" + achados.join("\\n"));
});

test("o detector pega select('*') e ignora select de colunas", () => {
  const tmp = fs.mkdtempSync(path.join(RAIZ, "node_modules", ".select-star-"));
  try {
    fs.mkdirSync(path.join(tmp, "src/hooks"), { recursive: true });
    fs.writeFileSync(
      path.join(tmp, "src/hooks/ruim.ts"),
      "await supabase.from('drivers').select('*');\nawait supabase\n  .from('contacts')\n  .select(\"*\");\n",
    );
    fs.writeFileSync(
      path.join(tmp, "src/hooks/bom.ts"),
      "await supabase.from('drivers').select('id,name');\n",
    );
    const achados = violacoes(tmp);
    assert.equal(achados.length, 2, achados.join("\\n"));
    assert.ok(achados.every((l) => l.startsWith("src/hooks/ruim.ts")));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
