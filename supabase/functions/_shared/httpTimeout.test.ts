import { assertEquals, assertRejects } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { comPrazo, ehTimeout, TIMEOUT_CURTO_MS } from "./httpTimeout.ts";

Deno.test("comPrazo aborta o fetch que nunca responde", async () => {
  // fetchFn que nunca resolve: sem prazo, o teste ficaria pendurado.
  const travado: typeof fetch = (_input, init) =>
    new Promise((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => reject(init.signal!.reason));
    });
  const err = await assertRejects(() => comPrazo(travado, 30)("https://example.test/"));
  assertEquals(ehTimeout(err), true);
});

Deno.test("comPrazo deixa passar a resposta normal", async () => {
  const ok: typeof fetch = () => Promise.resolve(new Response("ok", { status: 200 }));
  const res = await comPrazo(ok, TIMEOUT_CURTO_MS)("https://example.test/");
  assertEquals(res.status, 200);
});

Deno.test("comPrazo respeita o signal do chamador", async () => {
  const travado: typeof fetch = (_input, init) =>
    new Promise((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => reject(init.signal!.reason));
    });
  const ctrl = new AbortController();
  const p = comPrazo(travado, 60_000)("https://example.test/", { signal: ctrl.signal });
  ctrl.abort();
  const err = await assertRejects(() => p);
  assertEquals(ehTimeout(err), true);
});

Deno.test("ehTimeout nao confunde erro de rede com prazo", () => {
  assertEquals(ehTimeout(new TypeError("Failed to fetch")), false);
  assertEquals(ehTimeout(new DOMException("tempo", "TimeoutError")), true);
});
