import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";

const DISPATCHER = "sb_secret_teste_dispatcher";
const SERVICE = "service-role-key";

Deno.env.set("SUPABASE_URL", "https://projeto.supabase.co");
Deno.env.set("SUPABASE_ANON_KEY", "anon-key");
Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", SERVICE);

let carregado: Promise<typeof import("./dispatcher.ts")> | null = null;
function mod(): Promise<typeof import("./dispatcher.ts")> {
  if (!carregado) carregado = import("./dispatcher.ts");
  return carregado;
}

function req(headers: Record<string, string> = {}): Request {
  return new Request("https://x/f", { method: "POST", headers });
}

function jwtComRole(role: string, exp = Math.floor(Date.now() / 1000) + 600): string {
  const b64 = (o: unknown) =>
    btoa(JSON.stringify(o)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ role, exp, sub: "cron" })}.assinatura`;
}

Deno.test("bearerToken: extrai o token e recusa header sem Bearer", async () => {
  const m = await mod();
  assertEquals(m.bearerToken(req({ Authorization: "Bearer abc" })), "abc");
  assertEquals(m.bearerToken(req({ Authorization: "bearer abc" })), "abc");
  assertEquals(m.bearerToken(req({ Authorization: "abc" })), null);
  assertEquals(m.bearerToken(req({ Authorization: "Bearer   " })), null);
  assertEquals(m.bearerToken(req()), null);
});

Deno.test("isCronCaller: chave do vault entra sem consultar a Auth API", async () => {
  Deno.env.set("DISPATCHER_KEY", DISPATCHER);
  let chamouFetch = false;
  const original = globalThis.fetch;
  globalThis.fetch = (() => {
    chamouFetch = true;
    return Promise.resolve(new Response("{}", { status: 500 }));
  }) as typeof fetch;
  try {
    const m = await mod();
    assertEquals(await m.isCronCaller(req({ Authorization: `Bearer ${DISPATCHER}` })), true);
  } finally {
    globalThis.fetch = original;
  }
  assertEquals(chamouFetch, false);
});

Deno.test("isCronCaller: apikey sozinho nao autoriza (o cron manda os dois)", async () => {
  Deno.env.set("DISPATCHER_KEY", DISPATCHER);
  const m = await mod();
  assertEquals(await m.isCronCaller(req({ apikey: DISPATCHER })), false);
});

Deno.test("isCronCaller: token de anon nega", async () => {
  Deno.env.set("DISPATCHER_KEY", DISPATCHER);
  const m = await mod();
  assertEquals(
    await m.isCronCaller(req({ Authorization: `Bearer ${jwtComRole("anon")}` })),
    false,
  );
});

Deno.test("isCronCaller: service_role continua autorizado (chamada manual)", async () => {
  Deno.env.set("DISPATCHER_KEY", DISPATCHER);
  const m = await mod();
  assertEquals(await m.isCronCaller(req({ Authorization: `Bearer ${SERVICE}` })), true);
});

Deno.test("isCronCaller: sem DISPATCHER_KEY e sem token => fail-closed", async () => {
  Deno.env.delete("DISPATCHER_KEY");
  const m = await mod();
  assertEquals(await m.isCronCaller(req({ Authorization: `Bearer ${DISPATCHER}` })), false);
  assertEquals(await m.isCronCaller(req()), false);
});

// O corpo segue o formato unico (`{error:{code,message,fields},meta}`) e o codigo
// acompanha o status: antes saia 401 carregando `code: "FORBIDDEN"` no topo do
// body, sem `fields`, sem `meta` e sem `x-contract-version`.
Deno.test("requireCronCaller: 401 UNAUTHORIZED no formato unico e null com chave", async () => {
  Deno.env.set("DISPATCHER_KEY", DISPATCHER);
  const m = await mod();
  const negado = await m.requireCronCaller(req());
  assertEquals(negado instanceof Response, true);
  assertEquals(negado!.status, 401);
  assertEquals(negado!.headers.get("x-contract-version"), "v1");
  const corpo = await negado!.json();
  assertEquals(corpo.error.code, "UNAUTHORIZED");
  assertEquals(corpo.error.fields, []);
  assertEquals(typeof corpo.meta.timestamp, "string");
  assertEquals(await m.requireCronCaller(req({ Authorization: `Bearer ${DISPATCHER}` })), null);
});