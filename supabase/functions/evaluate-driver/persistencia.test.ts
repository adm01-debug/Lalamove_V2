import { assert, assertEquals } from "jsr:@std/assert@1";

const raiz = new URL(".", import.meta.url);

async function fonte(relativo: string): Promise<string> {
  return await Deno.readTextFile(new URL(relativo, raiz));
}

Deno.test("saveEvaluation devolve false quando o insert falha (antes o erro era descartado)", async () => {
  const s = await fonte("./index.ts");
  const i = s.indexOf("async function saveEvaluation(");
  assert(i > 0, "saveEvaluation nao encontrada");
  const corpo = s.slice(i, i + 3200);

  assert(
    corpo.includes("const { error } = await supabase.from('driver_evaluations').insert([{"),
    "o insert precisa desestruturar o error para nao engolir a falha",
  );
  assert(
    corpo.includes("return false;"),
    "saveEvaluation precisa sinalizar falha de gravacao",
  );
  assert(
    corpo.includes("return true;"),
    "saveEvaluation precisa sinalizar sucesso",
  );
  // ordem: erro conferido antes do log de sucesso
  assertEquals(corpo.indexOf("if (error)") < corpo.indexOf("Evaluation saved to database"), true);
});

Deno.test("os updates/inserts de risco conferem o erro antes de seguir", async () => {
  const s = await fonte("./index.ts");
  for (const variavel of ["driverUpdateError", "blockAlertError", "approvalQueueError", "approvalAlertError"]) {
    assert(
      s.includes(`const { error: ${variavel} }`),
      `falta conferir o erro em ${variavel}`,
    );
  }
  assert(s.includes("const evaluationSaved = await saveEvaluation("), "o retorno de saveEvaluation precisa ser usado");
});