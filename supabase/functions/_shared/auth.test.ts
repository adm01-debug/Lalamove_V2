import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";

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

// auth.ts captura as variaveis no import; se a suite rodar sem elas (CI, sem
// .env), o createClient do requireRole falha. Importa o modulo so com o
// ambiente pronto e reaproveita a instancia.
let authModule: Promise<typeof import("./auth.ts")> | null = null;
function auth(): Promise<typeof import("./auth.ts")> {
  if (!authModule) {
    Deno.env.set("SUPABASE_URL", URL_);
    Deno.env.set("SUPABASE_ANON_KEY", ANON);
    Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", SERVICE);
    authModule = import("./auth.ts");
  }
  return authModule;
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
  dbRoles?: (string | { role: string; expires_at?: string | null })[];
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
      return json(
        (opts.dbRoles ?? []).map((r) => (typeof r === "string" ? { role: r, expires_at: null } : r)),
      );
    }
    return json({ message: "rota inesperada" }, 404);
  };
}

Deno.test("user_metadata.role nao promove ninguem (escalonamento por updateUser)", async () => {
  await withFetch(
    handlerFor({ user: { id: "u1", app_metadata: { role: "viewer" } }, dbRoles: ["viewer"] }),
    async () => {
      const { status } = await (await auth()).fetchRoleResolution(BEARER, ROLES, URL_, ANON, SERVICE);
      assertEquals(status, 403);
    },
  );
});

// Item 861: `has_role()` no banco ja expira papel vencido; o gate da edge nao.
// Um `admin` temporario com expires_at no passado continuava liberando a edge.
Deno.test("papel com expires_at vencido nao libera a edge (item 861)", async () => {
  await withFetch(
    handlerFor({
      user: { id: "u4", app_metadata: { role: "admin" } },
      dbRoles: [{ role: "admin", expires_at: "2020-01-01T00:00:00Z" }],
    }),
    async () => {
      const { status } = await (await auth()).fetchRoleResolution(BEARER, ROLES, URL_, ANON, SERVICE);
      assertEquals(status, 403);
    },
  );
});

Deno.test("papel com expires_at no futuro continua liberando (item 861)", async () => {
  const futuro = new Date(Date.now() + 86400000).toISOString();
  await withFetch(
    handlerFor({ user: { id: "u5" }, dbRoles: [{ role: "admin", expires_at: futuro }] }),
    async () => {
      const { status, userId } = await (await auth()).fetchRoleResolution(BEARER, ROLES, URL_, ANON, SERVICE);
      assertEquals(status, 200);
      assertEquals(userId, "u5");
    },
  );
});

Deno.test("admin reconhecido por user_roles mesmo sem claim de papel", async () => {
  await withFetch(handlerFor({ user: { id: "u2" }, dbRoles: ["admin"] }), async () => {
    const { status, userId } = await (await auth()).fetchRoleResolution(BEARER, ROLES, URL_, ANON, SERVICE);
    assertEquals(status, 200);
    assertEquals(userId, "u2");
  });
});

Deno.test("app_metadata.role so decide quando vem da Auth API", async () => {
  await withFetch(
    handlerFor({ user: { id: "u3", app_metadata: { role: "admin" } }, dbRoles: [] }),
    async () => {
      const { status } = await (await auth()).fetchRoleResolution(BEARER, ROLES, URL_, ANON, SERVICE);
      assertEquals(status, 200);
    },
  );
});

function tokenAssinaturaQualquer(sub: string): string {
  const enc = (o: unknown) =>
    btoa(JSON.stringify(o)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return `${enc({ alg: "HS256", typ: "JWT" })}.${
    enc({ sub, role: "authenticated", exp: Math.floor(Date.now() / 1000) + 3600 })
  }.${btoa("sig")}`;
}

// A Auth API aceita o token (200 em /auth/v1/user), mas o corpo nao traz `id`,
// entao `getUser()` nao resolve usuario e quem resolve o `sub` e o `getClaims`.
// Sem essa segunda via, um usuario legitimo levaria 401 na edge.
Deno.test("getUser sem id nao derruba o admin: getClaims resolve o sub", async () => {
  const sub = "u4";
  await withFetch(
    (url: string) => {
      if (url.includes("/auth/v1/user")) return json({});
      if (url.includes("/rest/v1/user_roles")) return json([{ role: "admin", expires_at: null }]);
      return json({ message: "rota inesperada" }, 404);
    },
    async () => {
      const { status, userId } = await (await auth())
        .fetchRoleResolution(`Bearer ${tokenAssinaturaQualquer(sub)}`, ROLES, URL_, ANON, SERVICE);
      assertEquals(userId, sub);
      assertEquals(status, 200);
    },
  );
});

// SEGURANCA: o inverso do teste acima. Quando a Auth API RECUSA o token
// (assinatura invalida), `getClaims` devolve erro e o `sub` do payload — que e
// so `atob`, escolhido por quem chama — nao pode valer. Antes deste teste, o
// fallback aceitava o `sub` decodificado e qualquer um que soubesse o uuid de um
// usuario com papel passava no gate; em `evaluate-driver` (verify_jwt = false)
// sem nem o gateway validar o token antes.
Deno.test("token com assinatura recusada pela Auth API -> 401, mesmo com sub no payload", async () => {
  let consultouPapel = false;
  await withFetch(
    (url: string) => {
      if (url.includes("/auth/v1/user")) return json({ message: "invalid JWT: signature is invalid" }, 401);
      if (url.includes("/rest/v1/user_roles")) {
        consultouPapel = true;
        return json([{ role: "admin", expires_at: null }]);
      }
      return json({ message: "rota inesperada" }, 404);
    },
    async () => {
      const { status, userId } = await (await auth())
        .fetchRoleResolution(`Bearer ${tokenAssinaturaQualquer("uuid-de-um-admin")}`, ROLES, URL_, ANON, SERVICE);
      assertEquals(status, 401);
      assertEquals(userId, null);
      assert(!consultouPapel, "nao deve consultar user_roles com token nao verificado");
    },
  );
});

Deno.test("token sem sub valido e jwt invalido -> 401", async () => {
  await withFetch(handlerFor({ user: null }), async () => {
    const { status } = await (await auth()).fetchRoleResolution("Bearer token-quebrado", ROLES, URL_, ANON, SERVICE);
    assert(status === 401);
  });
});

function tokenCom(claims: Record<string, unknown>): string {
  const enc = (o: unknown) =>
    btoa(JSON.stringify(o)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return `${enc({ alg: "HS256", typ: "JWT" })}.${enc(claims)}.${enc("sig")}`;
}

function handlerComAal(userId: string, aal: string) {
  return (url: string) => {
    if (url.includes("/auth/v1/user")) {
      return json({ id: userId, aud: "authenticated", app_metadata: {}, user_metadata: {}, aal });
    }
    if (url.includes("/rest/v1/user_roles")) return json([{ role: "admin" }]);
    return json({ message: "rota inesperada" }, 404);
  };
}

Deno.test("requireMfa: sessao aal1 recebe 403 MFA_REQUIRED", async () => {
  const token = tokenCom({ sub: "u5", role: "authenticated", aal: "aal1", exp: 4102444800 });
  await withFetch(handlerComAal("u5", "aal1"), async () => {
    const req = new Request(`${URL_}/functions/v1/x`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const { error } = await (await auth()).requireRole(req, ROLES, {}, { requireMfa: true });
    assert(error);
    assertEquals(error!.status, 403);
    assertEquals((await error!.json()).code, "MFA_REQUIRED");
  });
});

Deno.test("requireMfa: sessao aal2 passa", async () => {
  const token = tokenCom({ sub: "u6", role: "authenticated", aal: "aal2", exp: 4102444800 });
  await withFetch(handlerComAal("u6", "aal2"), async () => {
    const req = new Request(`${URL_}/functions/v1/x`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const { error } = await (await auth()).requireRole(req, ROLES, {}, { requireMfa: true });
    assertEquals(error, null);
  });
});

Deno.test("sem requireMfa, aal1 continua autorizado", async () => {
  const token = tokenCom({ sub: "u7", role: "authenticated", aal: "aal1", exp: 4102444800 });
  await withFetch(handlerComAal("u7", "aal1"), async () => {
    const req = new Request(`${URL_}/functions/v1/x`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const { error } = await (await auth()).requireRole(req, ROLES);
    assertEquals(error, null);
  });
});

// --- Etapa 105: isServiceRoleCaller (chamada agendada x chamada externa) ---

function jwtComRole(role: string, exp = Math.floor(Date.now() / 1000) + 600): string {
  const b64 = (o: unknown) =>
    btoa(JSON.stringify(o)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ role, exp, sub: "cron" })}.assinatura`;
}

Deno.test("isServiceRoleCaller: Bearer igual ao secret entra sem consultar a Auth API", async () => {
  let chamouFetch = false;
  await withFetch(() => {
    chamouFetch = true;
    return new Response("{}", { status: 500 });
  }, async () => {
    const mod = await auth();
    const req = new Request("https://x/f", { headers: { Authorization: `Bearer ${SERVICE}` } });
    assertEquals(await mod.isServiceRoleCaller(req), true);
  });
  assertEquals(chamouFetch, false);
});

Deno.test("isServiceRoleCaller: JWT de cron (claim service_role) entra quando a Auth API aceita", async () => {
  await withFetch(handlerFor({ user: { id: "cron" } }), async () => {
    const mod = await auth();
    const req = new Request("https://x/f", {
      headers: { Authorization: `Bearer ${jwtComRole("service_role")}` },
    });
    assertEquals(await mod.isServiceRoleCaller(req), true);
  });
});

Deno.test("isServiceRoleCaller: JWT de anon NAO entra, mesmo com JWT valido", async () => {
  await withFetch(handlerFor({ user: { id: "u9" } }), async () => {
    const mod = await auth();
    const req = new Request("https://x/f", {
      headers: { Authorization: `Bearer ${jwtComRole("anon")}` },
    });
    assertEquals(await mod.isServiceRoleCaller(req), false);
  });
});

Deno.test("isServiceRoleCaller: claim service_role forjado e recusado quando a Auth API nega", async () => {
  await withFetch(handlerFor({ user: null }), async () => {
    const mod = await auth();
    const req = new Request("https://x/f", {
      headers: { Authorization: `Bearer ${jwtComRole("service_role")}` },
    });
    assertEquals(await mod.isServiceRoleCaller(req), false);
  });
});

Deno.test("isServiceRoleCaller: JWT de cron expirado nao chega na Auth API", async () => {
  let chamouFetch = false;
  await withFetch(() => {
    chamouFetch = true;
    return new Response("{}", { status: 200 });
  }, async () => {
    const mod = await auth();
    const req = new Request("https://x/f", {
      headers: {
        Authorization: `Bearer ${jwtComRole("service_role", Math.floor(Date.now() / 1000) - 60)}`,
      },
    });
    assertEquals(await mod.isServiceRoleCaller(req), false);
  });
  assertEquals(chamouFetch, false);
});

Deno.test("isServiceRoleCaller: sem Authorization, false", async () => {
  const mod = await auth();
  assertEquals(await mod.isServiceRoleCaller(new Request("https://x/f")), false);
});

Deno.test("requireAdmin exige MFA por padrao (item 766)", async () => {
  const token = tokenCom({ sub: "u8", role: "authenticated", aal: "aal1", exp: 4102444800 });
  await withFetch(handlerComAal("u8", "aal1"), async () => {
    const req = new Request(`${URL_}/functions/v1/x`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const { error } = await (await auth()).requireAdmin(req);
    assert(error);
    assertEquals(error!.status, 403);
    assertEquals((await error!.json()).code, "MFA_REQUIRED");
  });
});

Deno.test("requireAdmin respeita requireMfa:false explicito", async () => {
  const token = tokenCom({ sub: "u9", role: "authenticated", aal: "aal1", exp: 4102444800 });
  await withFetch(handlerComAal("u9", "aal1"), async () => {
    const req = new Request(`${URL_}/functions/v1/x`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const { error } = await (await auth()).requireAdmin(req, {}, { requireMfa: false });
    assertEquals(error, null);
  });
});

Deno.test("requireAdmin existe e devolve 401 sem Authorization (TS2305 corrigido)", async () => {
  const mod = await auth();
  assertEquals(typeof mod.requireAdmin, "function");
  const out = await mod.requireAdmin(new Request("https://x/f"));
  assertEquals(out.error?.status, 401);
});

Deno.test("requireRole e isServiceRoleCaller: aceitam a chave nova (sb_secret_) do proprio projeto", async () => {
  const nova = "sb_secret_teste_auth";
  const antes = Deno.env.get("SUPABASE_SECRET_KEYS");
  Deno.env.set("SUPABASE_SECRET_KEYS", JSON.stringify({ default: nova }));
  try {
    const { requireRole, isServiceRoleCaller } = await auth();
    const req = new Request("https://x/f", { headers: { Authorization: `Bearer ${nova}` } });
    assertEquals((await requireRole(req, ["admin"])).error, null);
    assertEquals(await isServiceRoleCaller(req), true);
  } finally {
    if (antes === undefined) Deno.env.delete("SUPABASE_SECRET_KEYS");
    else Deno.env.set("SUPABASE_SECRET_KEYS", antes);
  }
});
