import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";

/**
 * Guarda contra a regressao que existia em `check-driver-alerts` e
 * `external-companies`: `const contractVersion = resolveContractVersion(req)`
 * nasceu dentro do `try` e o `catch` devolvia o erro no formato unico usando a
 * variavel — fora de escopo. O tratamento de erro estourava com
 * `ReferenceError` e a funcao respondia 500 sem corpo, mascarando a causa real.
 */
const FUNCTIONS_DIR = new URL("../", import.meta.url);

interface Violacao {
  funcao: string;
  declaracao: number;
  catch: number;
}

const DECL = "const contractVersion = resolveContractVersion(req)";

function indentOf(line: string): number {
  return line.length - line.trimStart().length;
}

/** `try` de menor indentacao acima da declaracao, e o `catch` desse `try`. */
function tryQueEnvolve(lines: string[], declIndex: number): number | null {
  const indentDecl = indentOf(lines[declIndex]);
  for (let i = declIndex - 1; i >= 0; i--) {
    if (lines[i].trim() === "try {" && indentOf(lines[i]) < indentDecl) return i;
  }
  return null;
}

function catchDoTry(lines: string[], tryIndex: number): number | null {
  const indentTry = indentOf(lines[tryIndex]);
  for (let i = tryIndex + 1; i < lines.length; i++) {
    if (/^\s*\}?\s*catch\s*\(/.test(lines[i]) && indentOf(lines[i]) === indentTry) return i;
  }
  return null;
}

async function violacoes(): Promise<Violacao[]> {
  const achados: Violacao[] = [];
  for await (const entrada of Deno.readDir(FUNCTIONS_DIR)) {
    if (!entrada.isDirectory || entrada.name.startsWith("_")) continue;
    const arquivo = new URL(`${entrada.name}/index.ts`, FUNCTIONS_DIR);
    let texto: string;
    try {
      texto = await Deno.readTextFile(arquivo);
    } catch {
      continue; // funcao sem index.ts
    }
    const lines = texto.split("\n");
    lines.forEach((line, declIndex) => {
      if (!line.includes(DECL)) return;
      const tryIndex = tryQueEnvolve(lines, declIndex);
      if (tryIndex === null) return;
      const catchIndex = catchDoTry(lines, tryIndex);
      if (catchIndex === null) return;
      const usaDepois = lines.slice(catchIndex + 1).some((l) => l.includes("contractVersion"));
      if (usaDepois) {
        achados.push({ funcao: entrada.name, declaracao: declIndex + 1, catch: catchIndex + 1 });
      }
    });
  }
  return achados;
}

Deno.test("nenhuma funcao declara contractVersion dentro do try e usa no catch", async () => {
  const achados = await violacoes();
  assertEquals(
    achados,
    [],
    `declaracao dentro do try e uso no catch (ReferenceError na mao): ${JSON.stringify(achados)}`,
  );
});