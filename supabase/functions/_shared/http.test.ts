import { assert, assertEquals, assertRejects } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { DEFAULT_TIMEOUT_MS, postJson, postRaw, timeoutError } from "./http.ts";

// Etapa 173: um provedor que aceita a conexao e nunca responde. Antes do
// AbortController, cada `await fetch` destes canais prendia o laco de
// destinatarios do send-notification ate o limite da edge function.
const fetchQueNuncaResponde: typeof fetch = (_input, init) =>
  new Promise<Response>((_resolve, reject) => {
    init?.signal?.addEventListener("abort", () =>
      reject(new DOMException("The operation was aborted.", "AbortError")));
  });

Deno.test("http: postRaw aborta quando o provedor nao responde", async () => {
  const inicio = Date.now();
  await assertRejects(
    () => postRaw("https://provedor.invalid/hook", { body: "{}" }, 25, fetchQueNuncaResponde),
    DOMException,
  );
  assert(Date.now() - inicio < 5000, "timeout nao aplicado");
});

Deno.test("http: postJson aborta quando o provedor nao responde", async () => {
  await assertRejects(
    () => postJson("https://provedor.invalid/api", undefined, { a: 1 }, 25, fetchQueNuncaResponde),
    DOMException,
  );
});

Deno.test("http: postRaw preserva headers do chamador e nao inventa Content-Type", async () => {
  let capturado: RequestInit | undefined;
  const fetchOk: typeof fetch = (_input, init) => {
    capturado = init;
    return Promise.resolve(new Response("ok", { status: 200 }));
  };
  await postRaw("https://exemplo.invalid/", { headers: { apikey: "k" } }, 1000, fetchOk);
  assertEquals(capturado?.headers, { apikey: "k" });
  assertEquals(capturado?.method, "POST");
  assert(capturado?.signal instanceof AbortSignal);
});

Deno.test("http: postJson injeta Content-Type application/json", async () => {
  let capturado: RequestInit | undefined;
  const fetchOk: typeof fetch = (_input, init) => {
    capturado = init;
    return Promise.resolve(
      new Response(JSON.stringify({ id: 1 }), { status: 200, headers: { "Content-Type": "application/json" } }),
    );
  };
  const res = await postJson("https://exemplo.invalid/", { apikey: "k" }, { a: 1 }, 1000, fetchOk);
  assertEquals((capturado?.headers as Record<string, string>)["Content-Type"], "application/json");
  assertEquals((capturado?.headers as Record<string, string>).apikey, "k");
  assertEquals(res.ok, true);
  assertEquals(res.json, { id: 1 });
});

Deno.test("http: default de prazo e 10s e a mensagem traz o valor", () => {
  assertEquals(DEFAULT_TIMEOUT_MS, 10_000);
  assert(timeoutError(250).includes("250"));
});
