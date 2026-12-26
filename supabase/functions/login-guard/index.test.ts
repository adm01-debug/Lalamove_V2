// A edge é pública (`verify_jwt = false`): quem pode limpar o histórico e quanto se pode registrar
// tem de ser decidido dentro dela. Banco e Auth são simulados no `fetch`.
import { assertEquals } from "jsr:@std/assert@1";

const chamadas: { caminho: string; corpo: Record<string, unknown> }[] = [];
let ipBloqueado = false;

const resposta = (corpo: unknown, status = 200) =>
  Promise.resolve(
    new Response(JSON.stringify(corpo), { status, headers: { "Content-Type": "application/json" } }),
  );

async function carregarHandler(): Promise<(req: Request) => Promise<Response>> {
  const serveReal = Deno.serve;
  let handler!: (req: Request) => Promise<Response>;
  Deno.env.set("SUPABASE_URL", "http://supabase.invalid");
  Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "chave-de-teste");
  Object.defineProperty(Deno, "serve", { configurable: true, value: (h: typeof handler) => (handler = h) });
  try {
    await import("./index.ts");
  } finally {
    Object.defineProperty(Deno, "serve", { configurable: true, value: serveReal });
  }
  return handler;
}

const handler = await carregarHandler();

async function chamar(action: string, email: string, headers: Record<string, string> = {}) {
  const fetchReal = globalThis.fetch;
  globalThis.fetch = async (input, init) => {
    const req = new Request(input, init);
    const caminho = new URL(req.url).pathname;
    if (caminho === "/auth/v1/user") {
      return req.headers.get("Authorization") === "Bearer token-da-ana"
        ? resposta({ id: "u1", email: "Ana@x.com" })
        : resposta({ message: "invalid JWT" }, 401);
    }
    chamadas.push({ caminho, corpo: await req.json() });
    if (caminho.endsWith("/check_login_lockout_v2")) {
      return resposta([{ is_locked: ipBloqueado, remaining_seconds: 900, attempt_count: 20, is_ip_blocked: ipBloqueado }]);
    }
    return resposta([{ is_locked: false, lockout_seconds: 0, attempt_count: 1 }]);
  };
  try {
    chamadas.length = 0;
    const res = await handler(
      new Request("http://edge.invalid/login-guard", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...headers },
        body: JSON.stringify({ action, email }),
      }),
    );
    await res.body?.cancel();
    return { status: res.status, rpcs: chamadas.map((c) => c.caminho.split("/").pop()) };
  } finally {
    globalThis.fetch = fetchReal;
  }
}

Deno.test("clear sem sessão (sem token ou só com a anon key) não apaga nada", async () => {
  assertEquals(await chamar("clear", "ana@x.com"), { status: 401, rpcs: [] });
  assertEquals(await chamar("clear", "ana@x.com", { Authorization: "Bearer anon-key" }), { status: 401, rpcs: [] });
});

Deno.test("clear com a sessão de outra pessoa não apaga nada", async () => {
  assertEquals(await chamar("clear", "bia@x.com", { Authorization: "Bearer token-da-ana" }), { status: 403, rpcs: [] });
});

Deno.test("clear com a sessão do próprio e-mail apaga", async () => {
  assertEquals(await chamar("clear", "ANA@x.com", { Authorization: "Bearer token-da-ana" }), {
    status: 200,
    rpcs: ["clear_login_attempts"],
  });
});

Deno.test("record para no 21º pedido do mesmo IP, mesmo trocando o x-forwarded-for", async () => {
  for (let i = 0; i < 20; i++) {
    const r = await chamar("record", `v${i}@x.com`, { "cf-connecting-ip": "203.0.113.9", "x-forwarded-for": `10.0.0.${i}` });
    assertEquals(r.status, 200);
  }
  assertEquals(
    await chamar("record", "v20@x.com", { "cf-connecting-ip": "203.0.113.9", "x-forwarded-for": "10.0.1.1" }),
    { status: 429, rpcs: [] },
  );
});

Deno.test("record de IP já bloqueado no banco não escreve", async () => {
  ipBloqueado = true;
  try {
    assertEquals(await chamar("record", "ana@x.com", { "cf-connecting-ip": "198.51.100.7" }), {
      status: 200,
      rpcs: ["check_login_lockout_v2"],
    });
  } finally {
    ipBloqueado = false;
  }
});
