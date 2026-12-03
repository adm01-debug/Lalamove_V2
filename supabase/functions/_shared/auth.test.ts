import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { fetchRoleResolution } from "./auth.ts";

const URL_ = "https://projeto.supabase.co";
const ANON = "anon-key";
const SERVICE = "service-role-key";
const BEARER = "Bearer jwt-do-usuario";
const ROLES = ["admin"];

Deno.env.set("SUPABASE_URL", URL_);
Deno.env.set("SUPABASE_ANON_KEY", ANON);
Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", SERVICE);

type Handler = (url: string, init: RequestInit) => Response | Promise<Response>;

async function withFetch(handler: Handler, fn: () => Promise<void>) {
  const original = globalThis.fetch;
  globalThis.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
    return Promise.resolve(handler(String(input), init ?? {}));
  }) as typeof fetch;
  try {
    await fn();
  } finally {
    globalThis.fetch = original;
  }
}

const json = (body: unknown, status = 200) =>
  new Response(body === undefined ? "" : JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

// getUser() devolve o usuário da Auth API; user_roles vem do PostgREST.
function handlerFor(opts: {
  user: { id?: string; app_metadata?: Record<string, unknown> } | null;
  getUserStatus?: number;
  dbRoles?: string[];
}) {
  return (url: string) => {
    if (url.includes("/auth/v1/user")) {
      if (!opts.user) {
        return opts.getUserStatus === undefined
          ? json(undefined)
          : json({ message: "invalid claim" }, opts.getUserStatus);
      }
      return json({
        id: opts.user.id,
        aud: "authenticated",
        app_metadata: opts.user.app_metadata ?? {},
        user_metadata: {},
      });
    }
    if (url.includes("/rest/v1/user_roles")) {
      return json((opts.dbRoles ?? []).map((role) => ({ role })));
    }
    return json({ message: "rota inesperada" }, 404);
  };
}

Deno.test("user_metadata.role nao promove ninguem (escalonamento por updateUser)", async () => {
  await withFetch(
    handlerFor({ user: { id: "u1", app_metadata: { role: "viewer" } }, dbRoles: ["viewer"] }),
    async () => {
      const { status } = await fetchRoleResolution(BEARER, ROLES, URL_, ANON, SERVICE);
      assertEquals(status, 403);
    },
  );
});

Deno.test("admin reconhecido por user_roles mesmo sem claim de papel", async () => {
  await withFetch(handlerFor({ user: { id: "u2" }, dbRoles: ["admin"] }), async () => {
    const { status, userId } = await fetchRoleResolution(BEARER, ROLES, URL_, ANON, SERVICE);
    assertEquals(status, 200);
    assertEquals(userId, "u2");
  });
});

Deno.test("app_metadata.role so decide quando vem da Auth API", async () => {
  await withFetch(
    handlerFor({ user: { id: "u3", app_metadata: { role: "admin" } }, dbRoles: [] }),
    async () => {
      const { status } = await fetchRoleResolution(BEARER, ROLES, URL_, ANON, SERVICE);
      assertEquals(status, 200);
    },
  );
});

Deno.test("getUser falhando nao derruba o admin: getClaims resolve o sub", async () => {
  const sub = "u4";
  const payload = btoa(JSON.stringify({ sub, role: "authenticated", exp: Math.floor(Date.now() / 1000) + 3600 }))
    .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const token = `x.${payload}.${btoa("sig")}`;
  // getUser() responde 200 com body JSON vazio quando a sessao nao resolve
  // usuario; um 5xx viraria AuthRetryableFetchError e abortaria o token.
  await withFetch(
    handlerFor({ user: null, dbRoles: ["admin"] }),
    async () => {
      const { status, userId } = await fetchRoleResolution(`Bearer ${token}`, ROLES, URL_, ANON, SERVICE);
      assertEquals(userId, sub);
      assertEquals(status, 200);
    },
  );
});

Deno.test("token sem sub valido e jwt invalido -> 401", async () => {
  await withFetch(handlerFor({ user: null }), async () => {
    const { status } = await fetchRoleResolution("Bearer token-quebrado", ROLES, URL_, ANON, SERVICE);
    assert(status === 401);
  });
});
