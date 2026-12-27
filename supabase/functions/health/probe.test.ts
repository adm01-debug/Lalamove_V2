import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { criarSonda } from "./probe.ts";

Deno.test("health: requisicoes dentro do TTL fazem uma unica consulta", async () => {
  let consultas = 0;
  let agora = 0;
  const sonda = criarSonda(() => Promise.resolve(++consultas > 0), 10_000, () => agora);

  assertEquals(await Promise.all([sonda(), sonda(), sonda()]), [true, true, true]);
  agora = 9_999;
  await sonda();
  assertEquals(consultas, 1);

  agora = 10_000;
  await sonda();
  assertEquals(consultas, 2);
});

Deno.test("health: consulta que falha ou estoura vira false e tambem fica em cache", async () => {
  let consultas = 0;
  const sonda = criarSonda(
    () => {
      consultas++;
      return Promise.reject(new Error("connection refused"));
    },
    10_000,
    () => 0,
  );

  assertEquals(await sonda(), false);
  assertEquals(await sonda(), false);
  assertEquals(consultas, 1);
});

// O index.ts real, com o PostgREST trocado por um fetch falso: trava o que o
// monitor externo enxerga (status, corpo sem detalhe interno, metodos).
Deno.test({
  name: "health: 200/503 sem vazar o erro interno, 405 fora de GET/HEAD",
  permissions: { env: true, read: true, net: true },
  sanitizeOps: false,
  sanitizeResources: false,
  async fn(t) {
    let handler!: (req: Request) => Promise<Response>;
    let banco = () => new Response('[{"function":"geocode"}]', { status: 200 });
    let relogio = 0;
    const original = { serve: Deno.serve, fetch: globalThis.fetch, now: Date.now };

    Deno.env.set("SUPABASE_URL", "http://supabase.local");
    Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "chave-de-teste");
    Object.defineProperty(Deno, "serve", {
      configurable: true,
      value: (h: typeof handler) => (handler = h),
    });
    globalThis.fetch = () => Promise.resolve(banco());
    Date.now = () => relogio;

    const chamar = (method: string) => handler(new Request("http://x/health", { method }));

    try {
      await import("./index.ts");

      await t.step("banco respondendo: 200 com cache curto", async () => {
        const res = await chamar("GET");
        assertEquals(res.status, 200);
        assertEquals(res.headers.get("Cache-Control"), "public, max-age=10");
        assertEquals(await res.json(), { status: "ok" });
      });

      await t.step("banco com erro: 503 sem a mensagem do banco", async () => {
        banco = () =>
          new Response('{"code":"42501","message":"permission denied for table geo_settings"}', {
            status: 403,
          });
        relogio = 60_000;
        const res = await chamar("GET");
        assertEquals(res.status, 503);
        const corpo = await res.json();
        assertEquals(corpo.error, { code: "INTERNAL_ERROR", message: "indisponivel", fields: [] });
        assertEquals(JSON.stringify(corpo).includes("geo_settings"), false);
      });

      await t.step("HEAD e OPTIONS atendidos, POST recusado", async () => {
        assertEquals((await chamar("HEAD")).status, 503);
        assertEquals((await chamar("OPTIONS")).status, 204);
        assertEquals((await chamar("POST")).status, 405);
      });
    } finally {
      Object.defineProperty(Deno, "serve", { configurable: true, value: original.serve });
      globalThis.fetch = original.fetch;
      Date.now = original.now;
    }
  },
});
