#!/usr/bin/env node
/**
 * Gera `src/contracts/schemas.generated.ts` — a copia do registro de contratos
 * das Edge Functions (`supabase/functions/_shared/schemas.ts`) que o Vitest do
 * front consegue importar.
 *
 * O unico ajuste e o import do zod: no Deno vem de `https://deno.land/...`, no
 * front vem do pacote npm. Todo o resto (schemas, versoes, registro) e copiado
 * byte a byte — se as duas pontas divergirem, o teste do front falha.
 *
 * Uso:
 *   node scripts/ci/gerar-esquemas-contrato.mjs
 *   node scripts/ci/gerar-esquemas-contrato.mjs --check
 */
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const FONTE = path.join(RAIZ, "supabase/functions/_shared/schemas.ts");
const DESTINO = path.join(RAIZ, "src/contracts/schemas.generated.ts");

const IMPORT_ZOD_DENO = 'import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";';
const IMPORT_ZOD_FRONT = 'import { z } from "zod";';
const IMPORT_VERSION = 'import type { ContractVersion } from "./contract.ts";';

export function gerar() {
  const fonte = readFileSync(FONTE, "utf8");
  if (!fonte.includes(IMPORT_ZOD_DENO)) {
    throw new Error(
      `nao encontrei o import do zod no Deno em ${FONTE} — ajuste o gerador antes de seguir`,
    );
  }
  const sha = createHash("sha256").update(fonte).digest("hex");
  // O zod do front e v4 e o das Edge Functions v3. So tres construcoes mudam de
  // assinatura; o resto do registro e copiado sem tocar.
  const corpo = fonte
    .replace(IMPORT_ZOD_DENO, IMPORT_ZOD_FRONT)
    .replace(IMPORT_VERSION, 'type ContractVersion = "v1" | "v2";')
    // zod v4 exige a chave do record: `z.record(valor)` virou `z.record(chave, valor)`.
    .replace(/z\.record\(z\.unknown\(\)\)/g, 'z.record(z.string(), z.unknown())')
    .replace(/z\.record\(z\.string\(\)\)/g, 'z.record(z.string(), z.string())')
    // zod v4 renomeou a opcao: `errorMap: () => ({ message })` virou `error: () => message`.
    .replace(/errorMap: \(\) => \(\{\s*\n\s*message: ("(?:[^"]*)"),\s*\n\s*\}\)/g, 'error: () => $1')
    .replace(/\{\s*errorMap: \(\) => \(\{\s*message: ("(?:[^"]*)")\s*\}\)\s*\}/g, '{ error: () => $1 }');
  return `// ARQUIVO GERADO — nao edite a mao.
// Fonte: supabase/functions/_shared/schemas.ts (sha256 ${sha})
// Gere de novo com: node scripts/ci/gerar-esquemas-contrato.mjs
// O comportamento e coberto por src/contracts/fixtures.test.ts, que roda as
// mesmas 81 fixtures dos dois lados (Deno v3 x front v4).
${corpo}`;
}

if (import.meta.url === `file://${process.argv[1].replace(/\\/g, "/")}`) {
  const conteudo = gerar();
  if (process.argv.includes("--check")) {
    const atual = (() => {
      try {
        return readFileSync(DESTINO, "utf8");
      } catch {
        return "";
      }
    })();
    if (atual !== conteudo) {
      console.error(
        "Esquemas de contrato do front desatualizados: rode `node scripts/ci/gerar-esquemas-contrato.mjs`.",
      );
      process.exit(1);
    }
    console.log("Esquemas de contrato do front em dia.");
  } else {
    writeFileSync(DESTINO, conteudo);
    console.log(`Esquemas de contrato do front gravados em ${DESTINO}`);
  }
}
