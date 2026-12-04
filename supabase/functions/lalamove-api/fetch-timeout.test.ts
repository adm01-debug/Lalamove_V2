import { assertEquals, assertRejects } from "https://deno.land/std@0.224.0/assert/mod.ts";

// index.ts monta o client do Supabase no topo do modulo.
Deno.env.set("SUPABASE_URL", "http://127.0.0.1:54321");
Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "test-key");
const { fetchComTimeout } = await import("./index.ts");

Deno.test("fetchComTimeout aborta o fetch e libera o timer", async () => {
  const original = globalThis.fetch;
  const erros: unknown[] = [];
  globalThis.fetch = (_input: RequestInfo | URL, init?: RequestInit) => {
    const signal = init?.signal;
    return new Promise((_resolve, reject) => {
      signal?.addEventListener("abort", () => {
        const e = new DOMException("The operation was aborted.", "AbortError");
        erros.push(e);
        reject(e);
      });
    });
  };
  try {
    const inicio = Date.now();
    await assertRejects(
      () => fetchComTimeout("https://example.invalid/", { method: "POST" }, 25),
      DOMException,
    );
    const decorrido = Date.now() - inicio;
    assertEquals(erros.length, 1);
    assertEquals((erros[0] as DOMException).name, "AbortError");
    if (decorrido > 5000) throw new Error(`timeout nao aplicado: ${decorrido}ms`);
  } finally {
    globalThis.fetch = original;
  }
});
