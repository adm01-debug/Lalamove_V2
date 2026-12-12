import { assert, assertEquals } from "jsr:@std/assert@1";
import { ERROR_CODES } from "./contract.ts";

// Guarda de compilacao: `deno check` das 36 edges da main reprovava
// `bitrix24-sync` e `new-device-alert` porque usavam ERROR_CODES.FORBIDDEN e
// ERROR_CODES.INVALID_REQUEST, que nao existiam no mapa — o corpo de erro saia
// com `code: undefined` e o cliente nao sabia diferenciar 403 de 400.
// Este teste varre as edges e reprova qualquer chave usada que nao exista.

const ROOT = new URL("../", import.meta.url).pathname;

function listEdgeFiles(dir = ROOT): string[] {
  const out: string[] = [];
  for (const entry of Deno.readDirSync(dir)) {
    const full = `${dir}${entry.name}`;
    if (entry.isDirectory) {
      if (entry.name === "node_modules") continue;
      out.push(...listEdgeFiles(`${full}/`));
    } else if (entry.name.endsWith(".ts") && !entry.name.endsWith(".test.ts")) {
      out.push(full);
    }
  }
  return out;
}

function usedCodes(source: string): string[] {
  return [...source.matchAll(/ERROR_CODES\.([A-Za-z_][A-Za-z0-9_]*)/g)].map((m) => m[1]);
}

Deno.test("toda chave ERROR_CODES.<X> usada nas edges existe no mapa", () => {
  const known = new Set(Object.keys(ERROR_CODES));
  const missing = new Map<string, string[]>();
  for (const file of listEdgeFiles()) {
    for (const code of usedCodes(Deno.readTextFileSync(file))) {
      if (known.has(code)) continue;
      const rel = file.slice(ROOT.length);
      missing.set(code, [...(missing.get(code) ?? []), rel]);
    }
  }
  assertEquals(
    [...missing.keys()],
    [],
    `chave inexistente em ERROR_CODES: ${
      [...missing].map(([code, files]) => `${code} (${files.join(", ")})`).join("; ")
    }`,
  );
});

Deno.test("a varredura acha as chaves reais e reprova uma inventada", () => {
  assert(usedCodes("code: ERROR_CODES.UNAUTHORIZED, x: ERROR_CODES.INTERNAL_ERROR").includes("UNAUTHORIZED"));
  assertEquals(usedCodes("code: ERROR_CODES.NAO_EXISTE"), ["NAO_EXISTE"]);
  assert(!("NAO_EXISTE" in ERROR_CODES));
});