// Job ja executado: a marcacao na fila insiste, nunca lanca e nunca vira
// `mark_job_failed` (que reenfileiraria e repetiria o aviso).
import { assertEquals, assertStringIncludes } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { concluirJob, falharJob } from "./finalizacao.ts";

type Resposta = { data: unknown; error: { code: string; message: string } | null };
const REDE: Resposta = { data: null, error: { code: "", message: "fetch failed" } };
const JSONB: Resposta = { data: null, error: { code: "22P05", message: "unsupported Unicode escape" } };
const OK: Resposta = { data: true, error: null };

function fakeFila(respostas: Resposta[]) {
  const chamadas: Array<{ fn: string; args: Record<string, unknown> }> = [];
  const client = {
    rpc: (fn: string, args: Record<string, unknown>) => {
      chamadas.push({ fn, args });
      return Promise.resolve(respostas[chamadas.length - 1] ?? OK);
    },
  };
  return { client, chamadas };
}

Deno.test("falha passageira: repete mark_job_completed com o mesmo resultado", async () => {
  const { client, chamadas } = fakeFila([REDE, OK]);
  await concluirJob(client, "j1", { enviado: true }, 0);
  assertEquals(chamadas.map((c) => c.fn), ["mark_job_completed", "mark_job_completed"]);
  assertEquals(chamadas[1].args.p_result, { enviado: true });
});

Deno.test("banco fora: desiste na terceira sem lancar e sem marcar falha", async () => {
  const { client, chamadas } = fakeFila([REDE, REDE, REDE]);
  await concluirJob(client, "j1", null, 0);
  assertEquals(chamadas.map((c) => c.fn), Array(3).fill("mark_job_completed"));
});

Deno.test("resultado recusado pelo jsonb: conclui sem ele em vez de reexecutar o job", async () => {
  const { client, chamadas } = fakeFila([JSONB, OK]);
  await concluirJob(client, "j1", { texto: "x" }, 0);
  assertEquals(chamadas.map((c) => c.args.p_result), [{ texto: "x" }, null]);
});

async function errosNoConsole(acao: () => Promise<unknown>): Promise<string[]> {
  const original = console.error;
  const linhas: string[] = [];
  console.error = (...args: unknown[]) => void linhas.push(args.join(" "));
  try {
    await acao();
  } finally {
    console.error = original;
  }
  return linhas;
}

Deno.test("CAS perdido (false) nao repete e aparece no log de producao", async () => {
  const perdido: Resposta = { data: false, error: null };
  for (const fechar of [concluirJob, falharJob]) {
    const { client, chamadas } = fakeFila([perdido]);
    const linhas = await errosNoConsole(() =>
      fechar === concluirJob ? concluirJob(client, "j1", null, 0) : falharJob(client, "j1", "boom")
    );
    assertEquals(chamadas.length, 1);
    assertEquals(linhas.length, 1);
    assertStringIncludes(linhas[0], "Job j1 nao marcado");
  }
});

Deno.test("mark_job_failed nao e repetido: cada chamada conta uma tentativa", async () => {
  const { client, chamadas } = fakeFila([REDE]);
  await falharJob(client, "j1", "boom");
  assertEquals(chamadas.map((c) => c.fn), ["mark_job_failed"]);
});

Deno.test("o worker fecha o job so por concluirJob/falharJob", async () => {
  const fonte = await Deno.readTextFile(new URL("./index.ts", import.meta.url));
  assertStringIncludes(fonte, "await concluirJob(supabase, jobPayload.jobId, result);");
  assertStringIncludes(fonte, "await falharJob(supabase, jobPayload.jobId, errorMessage, errorStack);");
  assertEquals(/rpc\(['"]mark_job_(completed|failed)/.test(fonte), false);
});
